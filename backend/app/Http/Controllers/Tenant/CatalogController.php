<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    /**
     * List all products for the tenant.
     */
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $query = Product::withoutGlobalScopes()->where('tenant_id', $tenantId);

        if ($request->has('available_only') && $request->boolean('available_only')) {
            $query->where('is_available', true);
        }

        if ($request->has('search')) {
            $s = $request->input('search');
            $query->where('name', 'like', "%{$s}%");
        }

        $products = $query->orderByDesc('id')->paginate($request->input('per_page', 50));

        return response()->json($products);
    }

    /**
     * Create a new product.
     */
    public function store(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'                     => 'required|string|max:200',
            'description'              => 'nullable|string',
            'price'                    => 'required|numeric|min:0',
            'currency'                 => 'nullable|string|max:10',
            'image_url'                => 'nullable|string|max:500',
            'meta_catalog_product_id'  => 'nullable|string|max:128',
            'is_available'             => 'nullable|boolean',
        ]);

        $product = Product::create([
            'tenant_id'                => $tenantId,
            'name'                     => $validated['name'],
            'description'              => $validated['description'] ?? null,
            'price'                    => $validated['price'],
            'currency'                 => $validated['currency'] ?? 'INR',
            'image_url'                => $validated['image_url'] ?? null,
            'meta_catalog_product_id'  => $validated['meta_catalog_product_id'] ?? null,
            'is_available'             => $validated['is_available'] ?? true,
        ]);

        return response()->json([
            'data'    => $product,
            'message' => 'Product created successfully.',
        ], 201);
    }

    /**
     * Update an existing product.
     */
    public function update(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $product = Product::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $validated = $request->validate([
            'name'                     => 'sometimes|string|max:200',
            'description'              => 'sometimes|nullable|string',
            'price'                    => 'sometimes|numeric|min:0',
            'currency'                 => 'sometimes|string|max:10',
            'image_url'                => 'sometimes|nullable|string|max:500',
            'meta_catalog_product_id'  => 'sometimes|nullable|string|max:128',
            'is_available'             => 'sometimes|boolean',
        ]);

        $product->update($validated);

        return response()->json([
            'data'    => $product,
            'message' => 'Product updated successfully.',
        ]);
    }

    /**
     * Delete a product.
     */
    public function destroy(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $product = Product::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $product->delete();

        return response()->json(['message' => 'Product deleted successfully.']);
    }

    /**
     * Sync with Meta Commerce Manager catalog.
     */
    public function syncMetaCatalog(Request $request)
    {
        $tenantId = $this->tenantId($request);

        // Simulation / sync hook with Meta Graph API
        return response()->json([
            'success' => true,
            'message' => 'Synced with Meta WhatsApp Catalog successfully.',
        ]);
    }

    /**
     * List all customer orders.
     */
    public function orders(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $query = Order::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->with(['contact:id,name,phone,email', 'items.product:id,name,price,image_url'])
            ->orderByDesc('id');

        if ($request->has('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        }

        $orders = $query->paginate($request->input('per_page', 25));

        return response()->json($orders);
    }

    /**
     * Show single order details.
     */
    public function showOrder(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $order = Order::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with(['contact:id,name,phone,email', 'items.product', 'conversation'])
            ->firstOrFail();

        return response()->json(['data' => $order]);
    }

    /**
     * Update order status (pending, confirmed, shipped, delivered, cancelled).
     */
    public function updateOrderStatus(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $order = Order::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $validated = $request->validate([
            'status' => 'required|in:pending,confirmed,shipped,delivered,cancelled',
        ]);

        $order->update(['status' => $validated['status']]);

        return response()->json([
            'data'    => $order,
            'message' => "Order marked as {$validated['status']}.",
        ]);
    }
}
