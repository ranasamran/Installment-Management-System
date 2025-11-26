<?php

namespace App\Services;

use App\Models\Installment;
use App\Models\JournalEntry;
use App\Models\JournalItem;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\PurchaseOrder;
use App\Models\SalesInvoice;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(
        private readonly InstallmentPlanService $installmentPlanService
    ) {
    }

    /**
     * @param  array{
     *     payment_reference?: string|null,
     *     customer_id?: string|null,
     *     supplier_id?: string|null,
     *     payment_method_id?: string|null,
     *     amount: numeric-string|float|int,
     *     currency?: string|null,
     *     paid_at?: string|null,
     *     direction?: 'incoming'|'outgoing',
     *     status?: string|null,
     *     notes?: string|null,
     *     metadata?: array|null,
     *     allocations?: array<int, array{type: string, id: string, amount: float|int|string, notes?: string|null}>,
     *     journal?: array{
     *         debit_account_id?: string|null,
     *         credit_account_id?: string|null,
     *         entry_date?: string|null,
     *         description?: string|null,
     *         status?: string|null
     *     }
     * } $payload
     */
    public function record(array $payload): Payment
    {
        $allocations = Arr::get($payload, 'allocations', []);
        $amount = (float) ($payload['amount'] ?? 0);

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => ['Payment amount must be greater than zero.'],
            ]);
        }

        $allocationTotal = collect($allocations)->sum(function (array $allocation): float {
            return (float) ($allocation['amount'] ?? 0);
        });

        if ($allocationTotal > ($amount + 0.0001)) {
            throw ValidationException::withMessages([
                'allocations' => ['Allocated amount cannot exceed total payment amount.'],
            ]);
        }

        $direction = $payload['direction']
            ?? (!empty($payload['supplier_id']) ? 'outgoing' : 'incoming');

        return DB::transaction(function () use ($payload, $allocations, $amount, $allocationTotal, $direction): Payment {
            /** @var Payment $payment */
            $payment = Payment::create([
                'payment_reference' => $payload['payment_reference'] ?? null,
                'customer_id' => $payload['customer_id'] ?? null,
                'supplier_id' => $payload['supplier_id'] ?? null,
                'payment_method_id' => $payload['payment_method_id'] ?? null,
                'amount' => $amount,
                'unallocated_amount' => max($amount - $allocationTotal, 0),
                'currency' => $payload['currency'] ?? null,
                'paid_at' => $payload['paid_at'] ?? now(),
                'direction' => $direction,
                'status' => $payload['status'] ?? 'completed',
                'notes' => $payload['notes'] ?? null,
                'metadata' => $payload['metadata'] ?? null,
            ]);

            foreach ($allocations as $allocation) {
                $allocatable = $this->resolveAllocatable(
                    (string) Arr::get($allocation, 'type'),
                    Arr::get($allocation, 'id')
                );

                $this->guardPaymentParty($payment, $allocatable);

                $this->allocateToModel(
                    $payment,
                    $allocatable,
                    (float) Arr::get($allocation, 'amount', 0),
                    Arr::get($allocation, 'notes')
                );
            }

            if (! empty($payload['journal'])) {
                $this->createJournalEntry($payment, $payload['journal']);
            }

            return $payment->load('allocations.allocatable', 'journalEntry.items.account');
        });
    }

    private function resolveAllocatable(string $type, ?string $id): Model
    {
        if (! $id) {
            throw ValidationException::withMessages([
                'allocations' => ['Allocation id is required.'],
            ]);
        }

        return match ($type) {
            'sales_invoice' => SalesInvoice::lockForUpdate()->findOrFail($id),
            'installment' => Installment::lockForUpdate()->findOrFail($id),
            'purchase_order' => PurchaseOrder::lockForUpdate()->findOrFail($id),
            default => throw ValidationException::withMessages([
                'allocations' => ["Unsupported allocation type [{$type}]."],
            ]),
        };
    }

    private function guardPaymentParty(Payment $payment, Model $allocatable): void
    {
        if ($allocatable instanceof SalesInvoice && $payment->customer_id && $payment->customer_id !== $allocatable->customer_id) {
            throw ValidationException::withMessages([
                'allocations' => ['Invoice does not belong to the selected customer.'],
            ]);
        }

        if ($allocatable instanceof Installment) {
            $allocatable->loadMissing('plan.salesInvoice');
            $invoice = $allocatable->plan?->salesInvoice;

            if ($invoice && $payment->customer_id && $payment->customer_id !== $invoice->customer_id) {
                throw ValidationException::withMessages([
                    'allocations' => ['Installment does not belong to the selected customer.'],
                ]);
            }
        }

        if ($allocatable instanceof PurchaseOrder && $payment->supplier_id && $payment->supplier_id !== $allocatable->supplier_id) {
            throw ValidationException::withMessages([
                'allocations' => ['Purchase order does not belong to the selected supplier.'],
            ]);
        }
    }

    private function allocateToModel(Payment $payment, Model $allocatable, float $amount, ?string $notes = null): void
    {
        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'allocations' => ['Allocation amount must be greater than zero.'],
            ]);
        }

        PaymentAllocation::create([
            'payment_id' => $payment->id,
            'allocatable_id' => $allocatable->getKey(),
            'allocatable_type' => $allocatable::class,
            'amount' => $amount,
            'notes' => $notes,
        ]);

        if ($allocatable instanceof Installment) {
            $this->applyToInstallment($allocatable, $amount);
        } elseif ($allocatable instanceof SalesInvoice) {
            $this->applyToInvoice($allocatable, $amount);
        } elseif ($allocatable instanceof PurchaseOrder) {
            $this->applyToPurchaseOrder($allocatable, $amount);
        }

        $payment->unallocated_amount = max(($payment->unallocated_amount ?? 0) - $amount, 0);
        $payment->save();
    }

    private function applyToInstallment(Installment $installment, float $amount): void
    {
        $installment->amount_paid = (float) $installment->amount_paid + $amount;
        $installment->balance_due = max($installment->amount - $installment->amount_paid, 0);

        if ($installment->balance_due <= 0) {
            $installment->status = 'paid';
            $installment->paid_at ??= now();
        } elseif ($installment->amount_paid > 0) {
            $installment->status = 'partial';
        }

        $installment->save();

        $installment->loadMissing('plan.salesInvoice');

        if ($installment->plan?->salesInvoice) {
            $this->applyToInvoice($installment->plan->salesInvoice, $amount);
            $this->installmentPlanService->refreshStatus($installment->plan);
        }
    }

    private function applyToInvoice(SalesInvoice $invoice, float $amount): void
    {
        $invoice->amount_paid = (float) $invoice->amount_paid + $amount;
        $invoice->balance_due = max($invoice->total_amount - $invoice->amount_paid, 0);

        if ($invoice->balance_due <= 0) {
            $invoice->invoice_status = 'paid';
            $invoice->status = 'paid';
        } elseif ($invoice->amount_paid > 0) {
            $invoice->invoice_status = 'partial';
            $invoice->status = 'pending';
        } else {
            $invoice->invoice_status = 'pending';
            $invoice->status = 'pending';
        }

        $invoice->save();
    }

    private function applyToPurchaseOrder(PurchaseOrder $purchaseOrder, float $amount): void
    {
        $purchaseOrder->amount_paid = (float) $purchaseOrder->amount_paid + $amount;
        $purchaseOrder->balance_due = max(($purchaseOrder->total_amount ?? 0) - $purchaseOrder->amount_paid, 0);

        if ($purchaseOrder->balance_due <= 0) {
            $purchaseOrder->payment_status = 'paid';
        } elseif ($purchaseOrder->amount_paid > 0) {
            $purchaseOrder->payment_status = 'partial';
        } else {
            $purchaseOrder->payment_status = 'pending';
        }

        $purchaseOrder->save();
    }

    /**
     * @param  array{
     *     debit_account_id?: string|null,
     *     credit_account_id?: string|null,
     *     entry_date?: string|null,
     *     description?: string|null,
     *     status?: string|null
     * } $journalData
     */
    private function createJournalEntry(Payment $payment, array $journalData): void
    {
        $debitAccountId = $journalData['debit_account_id'] ?? null;
        $creditAccountId = $journalData['credit_account_id'] ?? null;

        if (! $debitAccountId || ! $creditAccountId) {
            throw ValidationException::withMessages([
                'journal' => ['Both debit_account_id and credit_account_id are required for journal entries.'],
            ]);
        }

        $entry = JournalEntry::create([
            'reference_type' => Payment::class,
            'reference_id' => $payment->id,
            'entry_date' => $journalData['entry_date'] ?? ($payment->paid_at ?? now()),
            'description' => $journalData['description'] ?? "Payment {$payment->payment_reference}",
            'total_debit' => $payment->amount,
            'total_credit' => $payment->amount,
            'status' => $journalData['status'] ?? 'posted',
        ]);

        JournalItem::create([
            'journal_entry_id' => $entry->id,
            'account_id' => $debitAccountId,
            'debit' => $payment->amount,
            'credit' => 0,
            'description' => $journalData['description'] ?? null,
        ]);

        JournalItem::create([
            'journal_entry_id' => $entry->id,
            'account_id' => $creditAccountId,
            'debit' => 0,
            'credit' => $payment->amount,
            'description' => $journalData['description'] ?? null,
        ]);
    }
}

