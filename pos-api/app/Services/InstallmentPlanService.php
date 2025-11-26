<?php

namespace App\Services;

use App\Models\Installment;
use App\Models\InstallmentPlan;
use App\Models\SalesInvoice;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InstallmentPlanService
{
    /**
     * @param  array{
     *     sales_invoice_id: string,
     *     name?: string|null,
     *     installments: array<int, array{due_date?: string|null, amount: float|int|string}>
     * }  $payload
     */
    public function createPlan(array $payload): InstallmentPlan
    {
        $installments = Arr::get($payload, 'installments', []);

        if (empty($installments)) {
            throw ValidationException::withMessages([
                'installments' => ['At least one installment is required.'],
            ]);
        }

        return DB::transaction(function () use ($payload, $installments): InstallmentPlan {
            /** @var SalesInvoice $invoice */
            $invoice = SalesInvoice::lockForUpdate()
                ->with('installmentPlan')
                ->findOrFail($payload['sales_invoice_id']);

            if ($invoice->installmentPlan) {
                throw ValidationException::withMessages([
                    'sales_invoice_id' => ['This invoice already has an installment plan.'],
                ]);
            }

            $outstanding = (float) $invoice->balance_due;
            $installmentsTotal = collect($installments)->sum(fn (array $item): float => (float) $item['amount']);

            if ($outstanding <= 0) {
                throw ValidationException::withMessages([
                    'sales_invoice_id' => ['This invoice has no outstanding balance.'],
                ]);
            }

            if (abs($installmentsTotal - $outstanding) > 0.01) {
                throw ValidationException::withMessages([
                    'installments' => ['Installment total must match the outstanding invoice balance.'],
                ]);
            }

            /** @var InstallmentPlan $plan */
            $plan = InstallmentPlan::create([
                'sales_invoice_id' => $invoice->id,
                'customer_id' => $invoice->customer_id,
                'name' => $payload['name'] ?? null,
                'total_amount' => $installmentsTotal,
                'number_of_installments' => count($installments),
                'status' => 'active',
            ]);

            foreach ($installments as $index => $installmentData) {
                $plan->installments()->create([
                    'sequence' => $index + 1,
                    'due_date' => $installmentData['due_date'] ?? null,
                    'amount' => $installmentData['amount'],
                    'balance_due' => $installmentData['amount'],
                    'status' => 'pending',
                ]);
            }

            return $plan->load('salesInvoice.customer', 'installments');
        });
    }

    public function refreshStatus(InstallmentPlan $plan): void
    {
        $plan->loadMissing('installments');

        $allPaid = $plan->installments->every(fn (Installment $installment): bool => $installment->status === 'paid');

        $plan->status = $allPaid ? 'completed' : 'active';
        $plan->save();
    }
}

