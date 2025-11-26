<?php

namespace App\Services;

use App\Models\PurchaseItem;
use App\Models\PurchaseOrder;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PurchaseOrderService
{
    public function __construct(
        private readonly InventoryService $inventoryService
    ) {
    }

    public function create(array $payload, array $items): PurchaseOrder
    {
        return DB::transaction(function () use ($payload, $items): PurchaseOrder {
            $payload['po_number'] ??= 'PO-' . Str::ulid()->toBase32();
            $payload['status'] ??= 'pending';

            $purchaseOrder = PurchaseOrder::create($payload);

            $totalAmount = 0;

            foreach ($items as $item) {
                $item['total_price'] = (float) $item['quantity'] * (float) $item['unit_price'];
                $totalAmount += $item['total_price'];

                $purchaseOrder->items()->create($item);
            }

            $purchaseOrder->update([
                'total_amount' => $totalAmount,
                'balance_due' => $totalAmount,
            ]);

            return $purchaseOrder->load('supplier', 'items.product');
        });
    }

    public function receive(PurchaseOrder $purchaseOrder, array $data): PurchaseOrder
    {
        if ($purchaseOrder->status === 'received') {
            return $purchaseOrder->load('supplier', 'items.product');
        }

        return DB::transaction(function () use ($purchaseOrder, $data): PurchaseOrder {
            $batchNumber = Arr::get($data, 'batch_number', 'B-' . Str::ulid()->toBase32());
            $receivedDate = Arr::get($data, 'received_date', now()->toDateString());
            $expiryDate = Arr::get($data, 'expiry_date');

            $purchaseOrder->loadMissing('items', 'supplier');

            /** @var PurchaseItem $item */
            foreach ($purchaseOrder->items as $item) {
                $batch = $this->inventoryService->createBatch([
                    'product_id' => $item->product_id,
                    'supplier_id' => $purchaseOrder->supplier_id,
                    'batch_number' => $batchNumber,
                    'quantity' => $item->quantity,
                    'cost_price' => $item->unit_price,
                    'received_date' => $receivedDate,
                    'expiry_date' => $expiryDate,
                ]);

                $this->inventoryService->logMovement([
                    'product_id' => $item->product_id,
                    'batch_id' => $batch->id,
                    'quantity' => $item->quantity,
                    'type' => 'stock_in',
                    'reference_type' => 'purchase_order',
                    'reference_id' => $purchaseOrder->id,
                    'notes' => "Received via PO {$purchaseOrder->po_number}",
                ]);
            }

            $purchaseOrder->update([
                'status' => 'received',
                'received_date' => $receivedDate,
            ]);

            return $purchaseOrder->fresh()->load('supplier', 'items.product');
        });
    }
}

