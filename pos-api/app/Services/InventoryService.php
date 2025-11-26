<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\InventoryLog;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class InventoryService
{
    public function createBatch(array $attributes): Batch
    {
        return Batch::create($attributes);
    }

    public function decrementBatchQuantity(Batch $batch, int $quantity): Batch
    {
        return DB::transaction(function () use ($batch, $quantity): Batch {
            $batch->refresh();

            if ($batch->quantity < $quantity) {
                throw new \RuntimeException("Insufficient stock for batch {$batch->id}");
            }

            $batch->decrement('quantity', $quantity);

            return $batch;
        });
    }

    public function logMovement(array $attributes): InventoryLog
    {
        return InventoryLog::create($attributes);
    }

    public function productStock(string $productId): int
    {
        return (int) Batch::where('product_id', $productId)->sum('quantity');
    }

    public function batchesWithRelations(?string $productId = null): Collection
    {
        return Batch::with([
            'product:id,title,sku,reorder_level',
            'supplier:id,name',
        ])
            ->when($productId, fn ($query) => $query->where('product_id', $productId))
            ->latest('received_date')
            ->get();
    }

    public function totalInventoryValue(): float
    {
        return (float) Batch::selectRaw('SUM(quantity * cost_price) as total')->value('total') ?? 0;
    }
}

