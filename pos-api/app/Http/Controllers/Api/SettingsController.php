<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = SystemSetting::first();

        return response()->json($settings);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'company_name' => ['nullable', 'string', 'max:255'],
            'company_address' => ['nullable', 'string'],
            'company_phone' => ['nullable', 'string', 'max:255'],
            'company_email' => ['nullable', 'email'],
            'warehouse_name' => ['nullable', 'string', 'max:255'],
            'warehouse_address' => ['nullable', 'string'],
            'tax_rate' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'max:12'],
        ]);

        $settings = SystemSetting::query()->first();

        if ($settings) {
            $settings->update($data);
        } else {
            $settings = SystemSetting::create($data);
        }

        return response()->json($settings);
    }
}
