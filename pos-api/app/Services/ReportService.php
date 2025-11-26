<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SalesInvoice;
use App\Models\SalesItem;
use App\Models\Supplier;
use Illuminate\Support\Collection;

class ReportService
{
    public function dashboard(): array
    {
        $totalProducts = Product::count();
        $totalInventoryValue = (float) Batch::selectRaw('COALESCE(SUM(quantity * cost_price),0) as total')
            ->value('total');

        $lowStockProducts = Product::get()->filter(function (Product $product): bool {
            $stock = $product->batches()->sum('quantity');
            return $stock <= $product->reorder_level;
        })->count();

        $pendingOrders = PurchaseOrder::where('status', 'pending')->count();
        $totalSales = (float) SalesInvoice::selectRaw('COALESCE(SUM(total_amount),0) as total')->value('total');

        return [
            'total_products' => $totalProducts,
            'total_inventory_value' => $totalInventoryValue,
            'low_stock_products' => $lowStockProducts,
            'pending_orders' => $pendingOrders,
            'total_sales' => $totalSales,
        ];
    }

    public function inventoryReport(): Collection
    {
        return Product::with('batches')->get()
            ->map(function (Product $product) {
                $batches = $product->batches;
                $totalQuantity = $batches->sum('quantity');
                $totalValue = $batches->sum(fn (Batch $batch) => $batch->quantity * $batch->cost_price);

                return [
                    'product_title' => $product->title,
                    'total_quantity' => $totalQuantity,
                    'total_value' => $totalValue,
                    'batches_count' => $batches->count(),
                ];
            })
            ->sortByDesc('total_value')
            ->values();
    }

    public function supplierReport(): Collection
    {
        return Supplier::with('purchaseOrders')
            ->get()
            ->map(function (Supplier $supplier) {
                $totalOrders = $supplier->purchaseOrders->count();
                $totalSpent = $supplier->purchaseOrders->sum('total_amount');
                $pendingOrders = $supplier->purchaseOrders->where('status', 'pending')->count();

                return [
                    'supplier_name' => $supplier->name,
                    'total_orders' => $totalOrders,
                    'total_spent' => $totalSpent,
                    'pending_orders' => $pendingOrders,
                ];
            })
            ->sortByDesc('total_spent')
            ->values();
    }

    public function customerReport(): Collection
    {
        return Customer::with('salesInvoices')
            ->get()
            ->map(function (Customer $customer) {
                $invoices = $customer->salesInvoices;
                $invoiceIds = $invoices->pluck('id');
                $profit = SalesItem::whereIn('sales_invoice_id', $invoiceIds)->sum('profit');
                $totalSales = $invoices->sum('total_amount');
                $totalPaid = $invoices->sum('amount_paid');

                return [
                    'customer_name' => $customer->name,
                    'total_invoices' => $invoices->count(),
                    'total_sales' => $totalSales,
                    'total_profit' => $profit,
                    'pending_amount' => $totalSales - $totalPaid,
                ];
            })
            ->sortByDesc('total_sales')
            ->values();
    }

    public function profitLoss(): array
    {
        $totalRevenue = (float) SalesItem::sum('total_price');
        $totalProfit = (float) SalesItem::sum('profit');
        $totalCost = $totalRevenue - $totalProfit;
        $marginPercentage = $totalRevenue > 0 ? ($totalProfit / $totalRevenue) * 100 : 0;

        return [
            'total_revenue' => $totalRevenue,
            'total_cost' => $totalCost,
            'total_profit' => $totalProfit,
            'margin_percentage' => $marginPercentage,
        ];
    }
}

