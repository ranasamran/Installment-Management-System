<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePaymentRequest;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(
        private readonly PaymentService $paymentService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $payments = Payment::with(['paymentMethod', 'customer', 'supplier'])
            ->when($request->filled('customer_id'), fn ($query) => $query->where('customer_id', $request->input('customer_id')))
            ->when($request->filled('supplier_id'), fn ($query) => $query->where('supplier_id', $request->input('supplier_id')))
            ->when($request->filled('direction'), fn ($query) => $query->where('direction', $request->input('direction')))
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->input('status')))
            ->when($request->filled('allocatable_id'), function ($query) use ($request) {
                $query->whereHas('allocations', function ($q) use ($request) {
                    $q->where('allocatable_id', $request->input('allocatable_id'));
                    if ($request->filled('allocatable_type')) {
                        $q->where('allocatable_type', $request->input('allocatable_type'));
                    }
                });
            })
            ->latest('paid_at')
            ->paginate($request->integer('per_page', 15));

        return response()->json($payments);
    }

    public function store(StorePaymentRequest $request): JsonResponse
    {
        $payment = $this->paymentService->record($request->validated());

        return response()->json($payment, 201);
    }

    public function show(Payment $payment): JsonResponse
    {
        return response()->json(
            $payment->load([
                'paymentMethod',
                'customer',
                'supplier',
                'allocations.allocatable',
                'journalEntry.items.account',
            ])
        );
    }
}

