<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            Customer::orderBy('name')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email'],
        ]);

        $customer = Customer::create($data);

        return response()->json($customer, 201);
    }

    public function show(Customer $customer): JsonResponse
    {
        $customer->load([
            'salesInvoices' => function ($query) {
                $query->latest()->limit(5);
            },
            'payments' => function ($query) {
                $query->where('status', 'completed')
                      ->latest('paid_at')
                      ->limit(10);
            },
        ]);
        
        // Calculate financial summary
        $totalSales = (float) $customer->salesInvoices()->sum('total_amount');
        $totalPaid = (float) $customer->payments()
            ->where('direction', 'incoming')
            ->where('status', 'completed')
            ->sum('amount');
        
        $balanceDue = $totalSales - $totalPaid;
        
        return response()->json([
            ...$customer->toArray(),
            'balance_due' => round($balanceDue, 2),
            'total_sales' => round($totalSales, 2),
            'total_paid' => round($totalPaid, 2),
        ]);
    }

    public function payments(Customer $customer): JsonResponse
    {
        $payments = $customer->payments()
            ->with(['paymentMethod', 'allocations.allocatable'])
            ->latest('paid_at')
            ->paginate(15);
        
        return response()->json($payments);
    }

    public function update(Request $request, Customer $customer): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email'],
        ]);

        $customer->update($data);

        return response()->json($customer);
    }

    public function destroy(Customer $customer): JsonResponse
    {
        $customer->delete();

        return response()->json([
            'message' => 'Customer deleted successfully.',
        ]);
    }
}

