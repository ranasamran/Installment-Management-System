<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\SalesInvoice;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Str;

class SalesService
{
    public function __construct(
        private readonly InventoryService $inventoryService
    ) {
    }

    public function createInvoice(array $payload, array $items): SalesInvoice
    {
        return DB::transaction(function () use ($payload, $items): SalesInvoice {
            $payload['invoice_number'] ??= 'INV-' . Str::ulid()->toBase32();
            $payload['amount_paid'] ??= 0;
            $payload['due_date'] ??= $payload['invoice_date'];
            $payload['balance_due'] = max($payload['total_amount'] - $payload['amount_paid'], 0);
            $payload['invoice_status'] = $this->resolveInvoiceStatus($payload['amount_paid'], $payload['total_amount']);
            $payload['status'] ??= $payload['invoice_status'] === 'paid' ? 'paid' : 'pending';

            $invoice = SalesInvoice::create($payload);

            foreach ($items as $item) {
                /** @var Batch $batch */
                $batch = Batch::lockForUpdate()->findOrFail($item['batch_id']);

                if ($batch->quantity < $item['quantity']) {
                    throw ValidationException::withMessages([
                        'items' => ["Insufficient stock for batch {$batch->batch_number}"],
                    ]);
                }

                $unitCost = (float) $batch->cost_price;
                $totalPrice = (float) $item['unit_price'] * (int) $item['quantity'];
                $profit = ($item['unit_price'] - $unitCost) * $item['quantity'];

                $invoice->items()->create([
                    'product_id' => $item['product_id'],
                    'batch_id' => $batch->id,
                    'quantity' => $item['quantity'],
                    'unit_cost' => $unitCost,
                    'unit_price' => $item['unit_price'],
                    'total_price' => $totalPrice,
                    'profit' => $profit,
                ]);

                $this->inventoryService->decrementBatchQuantity($batch, $item['quantity']);

                $this->inventoryService->logMovement([
                    'product_id' => $item['product_id'],
                    'batch_id' => $batch->id,
                    'quantity' => -$item['quantity'],
                    'type' => 'stock_out',
                    'reference_type' => 'sales_invoice',
                    'reference_id' => $invoice->id,
                    'notes' => Arr::get($payload, 'notes', 'Sale processed'),
                ]);
            }

            return $invoice->load('customer', 'items.product', 'items.batch');
        });
    }

    private function resolveInvoiceStatus(float $amountPaid, float $totalAmount): string
    {
        if ($amountPaid >= $totalAmount) {
            return 'paid';
        }

        if ($amountPaid > 0) {
            return 'partial';
        }

        return 'pending';
    }
}

