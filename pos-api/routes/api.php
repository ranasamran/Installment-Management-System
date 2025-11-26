<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BatchController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\InstallmentPlanController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PaymentMethodController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\PurchaseOrderController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SalesInvoiceController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\SupplierController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('login', [AuthController::class, 'login']);
    Route::post('register', [AuthController::class, 'register']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('user', fn (Request $request) => $request->user()->load('roles'));
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function (): void {
    Route::apiResource('categories', CategoryController::class);
    
    Route::apiResource('suppliers', SupplierController::class);
    Route::get('suppliers/{supplier}/payments', [SupplierController::class, 'payments']);
    
    Route::apiResource('customers', CustomerController::class);
    Route::get('customers/{customer}/payments', [CustomerController::class, 'payments']);
    
    // Product search must come before apiResource to avoid conflict
    Route::get('products/search', [ProductController::class, 'search']);
    Route::get('products/{product}/history', [ProductController::class, 'history']);
    Route::apiResource('products', ProductController::class);

    Route::get('batches', [BatchController::class, 'index']);

    Route::apiResource('purchase-orders', PurchaseOrderController::class)->only(['index', 'store', 'show', 'destroy']);
    Route::post('purchase-orders/{purchase_order}/receive', [PurchaseOrderController::class, 'receive']);

    Route::apiResource('sales-invoices', SalesInvoiceController::class)->only(['index', 'store', 'show', 'destroy']);
    Route::apiResource('installment-plans', InstallmentPlanController::class)->only(['index', 'store', 'show']);

    Route::apiResource('payments', PaymentController::class)->only(['index', 'store', 'show']);
    Route::get('payment-methods', [PaymentMethodController::class, 'index']);

    Route::get('inventory/logs', [InventoryController::class, 'logs']);
    Route::get('inventory/summary', [InventoryController::class, 'summary']);

    Route::get('reports/dashboard', [ReportController::class, 'dashboard']);
    Route::get('reports/inventory', [ReportController::class, 'inventory']);
    Route::get('reports/suppliers', [ReportController::class, 'suppliers']);
    Route::get('reports/customers', [ReportController::class, 'customers']);
    Route::get('reports/profit-loss', [ReportController::class, 'profitLoss']);

    Route::get('settings', [SettingsController::class, 'show']);
    Route::put('settings', [SettingsController::class, 'update']);
});

