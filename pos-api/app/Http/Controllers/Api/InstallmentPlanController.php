<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInstallmentPlanRequest;
use App\Models\InstallmentPlan;
use App\Services\InstallmentPlanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InstallmentPlanController extends Controller
{
    public function __construct(
        private readonly InstallmentPlanService $installmentPlanService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $plans = InstallmentPlan::with(['salesInvoice.customer', 'installments'])
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->string('status')))
            ->when($request->filled('customer_id'), fn ($query) => $query->where('customer_id', $request->string('customer_id')))
            ->latest()
            ->paginate($request->integer('per_page', 15));

        return response()->json($plans);
    }

    public function store(StoreInstallmentPlanRequest $request): JsonResponse
    {
        $plan = $this->installmentPlanService->createPlan($request->validated());

        return response()->json($plan, 201);
    }

    public function show(InstallmentPlan $installmentPlan): JsonResponse
    {
        $installmentPlan->load([
            'salesInvoice.customer',
            'installments' => function ($query) {
                $query->orderBy('sequence');
            },
            'installments.paymentAllocations.payment.paymentMethod',
        ]);
        
        return response()->json($installmentPlan);
    }
}
