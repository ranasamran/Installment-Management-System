<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::with('category:id,name')
            ->withSum('batches as stock_quantity', 'quantity');

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('title', 'LIKE', "%{$search}%")
                  ->orWhere('sku', 'LIKE', "%{$search}%")
                  ->orWhere('isbn', 'LIKE', "%{$search}%")
                  ->orWhere('author', 'LIKE', "%{$search}%");
            });
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->input('category_id'));
        }

        $products = $query->orderBy('title')
            ->paginate(10);

        return response()->json($products);
    }

    public function search(Request $request): JsonResponse
    {
        $query = $request->input('q', '');
        $limit = $request->integer('limit', 20);
        
        if (strlen($query) < 2) {
            return response()->json([]);
        }
        
        $products = Product::with(['category:id,name', 'batches:id,product_id,quantity'])
            ->where(function ($q) use ($query) {
                $q->where('title', 'LIKE', "%{$query}%")
                  ->orWhere('sku', 'LIKE', "%{$query}%")
                  ->orWhere('isbn', 'LIKE', "%{$query}%")
                  ->orWhere('author', 'LIKE', "%{$query}%");
            })
            ->limit($limit)
            ->get()
            ->map(function ($product) {
                return [
                    'id' => $product->id,
                    'title' => $product->title,
                    'sku' => $product->sku,
                    'isbn' => $product->isbn,
                    'author' => $product->author,
                    'category_name' => $product->category?->name,
                    'stock_quantity' => $product->batches->sum('quantity'),
                    'image_url' => $product->image_url,
                ];
            });
        
        return response()->json($products);
    }


    public function store(Request $request): JsonResponse
    {
        $data = $this->validatedData($request);
        /** @var UploadedFile|null $image */
        $image = $data['image'] ?? null;
        unset($data['image']);

        if ($image instanceof UploadedFile) {
            $data['image_path'] = $image->store('products', 'public');
        }

        $product = Product::create($data);

        return response()->json($product->load('category'), 201);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json($product->load('category'));
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        // return response()->json($request->all());
        $data = $this->validatedData($request, $product->id);
        /** @var UploadedFile|null $image */
        $image = $data['image'] ?? null;
        unset($data['image']);

        if ($image instanceof UploadedFile) {
            if ($product->image_path) {
                Storage::disk('public')->delete($product->image_path);
            }

            $data['image_path'] = $image->store('products', 'public');
        }

        $product->update($data);

        return response()->json($product->load('category'));
    }

    public function destroy(Product $product): JsonResponse
    {
        if ($product->image_path) {
            Storage::disk('public')->delete($product->image_path);
        }

        $product->delete();

        return response()->json([
            'message' => 'Product deleted successfully.',
        ]);
    }

    public function history(Product $product): JsonResponse
    {
        $logs = \App\Models\InventoryLog::with(['product:id,title', 'batch:id,batch_number'])
            ->where('product_id', $product->id)
            ->latest()
            ->limit(50)
            ->get();

        return response()->json($logs);
    }

    private function validatedData(Request $request, ?string $productId = null): array
    {
        if ($request->has('category_id') && ! $request->filled('category_id')) {
            $request->merge(['category_id' => null]);
        }

        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'sku' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'sku')->ignore($productId),
            ],
            'isbn' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'isbn')->ignore($productId),
            ],
            'author' => ['nullable', 'string', 'max:255'],
            'edition' => ['nullable', 'string', 'max:255'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'description' => ['nullable', 'string'],
            'reorder_level' => ['required', 'integer', 'min:0'],
            'sell_price' => ['required', 'numeric', 'min:0'],
            'unit' => ['nullable', 'string', 'max:50'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'image' => ['nullable', 'image', 'max:2048'],
        ]);
    }
}
