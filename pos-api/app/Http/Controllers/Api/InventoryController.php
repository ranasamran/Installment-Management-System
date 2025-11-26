<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InventoryLog;
use App\Models\Product;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;

class InventoryController extends Controller
{
    public function __construct(
        private readonly InventoryService $inventoryService
    ) {
    }

    public function logs(): JsonResponse
    {
        $logs = InventoryLog::with([
            'product:id,title',
            'batch:id,batch_number',
        ])
            ->latest()
            ->limit(100)
            ->get();

        return response()->json($logs);
    }

    public function summary(): JsonResponse
    {
        $totalValue = $this->inventoryService->totalInventoryValue();

        $lowStock = Product::all()->filter(function (Product $product): bool {
            $qty = $product->batches()->sum('quantity');
            return $qty <= $product->reorder_level;
        })->count();

        return response()->json([
            'total_value' => $totalValue,
            'low_stock_products' => $lowStock,
        ]);
    }
}
