<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SalesInvoice;
use App\Services\SalesService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SalesInvoiceController extends Controller
{
    public function __construct(
        private readonly SalesService $salesService
    ) {
    }

    public function index(): JsonResponse
    {
        $invoices = SalesInvoice::with(['customer:id,name', 'installmentPlan'])
            ->latest('invoice_date')
            ->get();

        return response()->json($invoices);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_id' => ['required', 'exists:customers,id'],
            'invoice_date' => ['required', 'date'],
            'discount_percentage' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'exists:products,id'],
            'items.*.batch_id' => ['required', 'exists:batches,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0'],
        ]);

        $items = $data['items'];
        $subtotal = collect($items)->sum(fn ($item) => $item['quantity'] * $item['unit_price']);
        $discountPercentage = $data['discount_percentage'] ?? 0;
        $discountAmount = ($subtotal * $discountPercentage) / 100;
        $totalAmount = $subtotal - $discountAmount;

        $invoice = $this->salesService->createInvoice([
            'customer_id' => $data['customer_id'],
            'invoice_date' => $data['invoice_date'],
            'subtotal' => $subtotal,
            'discount_percentage' => $discountPercentage,
            'discount_amount' => $discountAmount,
            'total_amount' => $totalAmount,
            'amount_paid' => $data['amount_paid'] ?? 0,
            'notes' => $data['notes'] ?? null,
        ], $items);

        return response()->json($invoice, 201);
    }

    public function show(SalesInvoice $salesInvoice): JsonResponse
    {
        return response()->json(
            $salesInvoice->load('customer', 'items.product', 'items.batch', 'installmentPlan.installments')
        );
    }

    public function destroy(SalesInvoice $salesInvoice): JsonResponse
    {
        return response()->json([
            'message' => 'Sales invoices cannot be deleted once created.',
        ], 422);
    }
}
