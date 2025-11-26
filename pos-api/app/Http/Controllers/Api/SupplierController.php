<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SupplierController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            Supplier::orderBy('name')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email'],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'payment_terms' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);

        $supplier = Supplier::create($data);

        return response()->json($supplier, 201);
    }

    public function show(Supplier $supplier): JsonResponse
    {
        $supplier->load([
            'purchaseOrders' => function ($query) {
                $query->latest()->limit(5);
            },
            'payments' => function ($query) {
                $query->where('status', 'completed')
                      ->latest('paid_at')
                      ->limit(10);
            },
        ]);
        
        // Calculate financial summary
        $totalPurchased = (float) $supplier->purchaseOrders()->sum('total_amount');
        $totalPaid = (float) $supplier->payments()
            ->where('direction', 'outgoing')
            ->where('status', 'completed')
            ->sum('amount');
        
        $balanceDue = $totalPurchased - $totalPaid;
        
        return response()->json([
            ...$supplier->toArray(),
            'balance_due' => round($balanceDue, 2),
            'total_purchased' => round($totalPurchased, 2),
            'total_paid' => round($totalPaid, 2),
        ]);
    }

    public function payments(Supplier $supplier): JsonResponse
    {
        $payments = $supplier->payments()
            ->with(['paymentMethod', 'allocations.allocatable'])
            ->latest('paid_at')
            ->paginate(15);
        
        return response()->json($payments);
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'unique:suppliers,email,' . $supplier->id],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'payment_terms' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);

        $supplier->update($data);

        return response()->json($supplier);
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        $supplier->delete();

        return response()->json([
            'message' => 'Supplier deleted successfully.',
        ]);
    }
}
