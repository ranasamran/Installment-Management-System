<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly ReportService $reportService
    ) {
    }

    public function dashboard(): JsonResponse
    {
        return response()->json($this->reportService->dashboard());
    }

    public function inventory(): JsonResponse
    {
        return response()->json($this->reportService->inventoryReport());
    }

    public function suppliers(): JsonResponse
    {
        return response()->json($this->reportService->supplierReport());
    }

    public function customers(): JsonResponse
    {
        return response()->json($this->reportService->customerReport());
    }

    public function profitLoss(): JsonResponse
    {
        return response()->json($this->reportService->profitLoss());
    }
}
