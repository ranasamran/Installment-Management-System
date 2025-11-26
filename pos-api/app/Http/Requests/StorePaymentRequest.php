<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePaymentRequest extends FormRequest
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
            'payment_reference' => ['nullable', 'string', 'max:255', 'unique:payments,payment_reference'],
            'customer_id' => ['nullable', 'uuid', 'exists:customers,id'],
            'supplier_id' => ['nullable', 'uuid', 'exists:suppliers,id'],
            'payment_method_id' => ['nullable', 'uuid', 'exists:payment_methods,id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'currency' => ['nullable', 'string', 'max:12'],
            'paid_at' => ['nullable', 'date'],
            'direction' => ['nullable', Rule::in(['incoming', 'outgoing'])],
            'status' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string'],
            'metadata' => ['nullable', 'array'],
            'allocations' => ['nullable', 'array'],
            'allocations.*.type' => ['required_with:allocations.*.id,allocations.*.amount', Rule::in(['sales_invoice', 'installment', 'purchase_order'])],
            'allocations.*.id' => ['required_with:allocations.*.type', 'uuid'],
            'allocations.*.amount' => ['required_with:allocations.*.type', 'numeric', 'min:0.01'],
            'allocations.*.notes' => ['nullable', 'string'],
            'journal' => ['nullable', 'array'],
            'journal.debit_account_id' => ['required_with:journal', 'uuid', 'exists:accounts,id'],
            'journal.credit_account_id' => ['required_with:journal', 'uuid', 'exists:accounts,id'],
            'journal.entry_date' => ['nullable', 'date'],
            'journal.description' => ['nullable', 'string'],
            'journal.status' => ['nullable', Rule::in(['draft', 'posted', 'reversed'])],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $hasCustomer = filled($this->input('customer_id'));
            $hasSupplier = filled($this->input('supplier_id'));

            if (! $hasCustomer && ! $hasSupplier) {
                $validator->errors()->add('party', 'Select a customer or supplier for the payment.');
            }

            if ($hasCustomer && $hasSupplier) {
                $validator->errors()->add('party', 'Payment cannot target both a customer and a supplier.');
            }
        });
    }
}
