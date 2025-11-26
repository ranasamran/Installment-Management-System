<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreInstallmentPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'sales_invoice_id' => ['required', 'uuid', 'exists:sales_invoices,id'],
            'name' => ['nullable', 'string', 'max:255'],
            'installments' => ['required', 'array', 'min:1'],
            'installments.*.due_date' => ['nullable', 'date'],
            'installments.*.amount' => ['required', 'numeric', 'min:0.01'],
        ];
    }
}
