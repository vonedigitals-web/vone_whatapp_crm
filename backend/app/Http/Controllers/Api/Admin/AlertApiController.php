<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Alert;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AlertApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Alert::query()->with('tenant:id,name,business_name');

        if ($request->boolean('resolved')) {
            $query->where('is_resolved', true);
        } elseif ($request->has('resolved') && !$request->boolean('resolved')) {
            $query->where('is_resolved', false);
        }

        if ($request->filled('severity')) {
            $query->where('severity', $request->input('severity'));
        }

        if ($request->filled('tenant_id')) {
            $query->where('tenant_id', (int) $request->input('tenant_id'));
        }

        $alerts = $query->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $alerts->items(),
            'meta' => [
                'current_page' => $alerts->currentPage(),
                'last_page' => $alerts->lastPage(),
                'per_page' => $alerts->perPage(),
                'total' => $alerts->total(),
            ],
        ]);
    }

    public function resolve(int $id): JsonResponse
    {
        $alert = Alert::findOrFail($id);

        if ($alert->is_resolved) {
            return response()->json([
                'message' => 'Alert is already resolved.',
                'data' => $alert,
            ]);
        }

        $adminId = auth('admin')->id();

        $alert->update([
            'is_resolved' => true,
            'resolved_by' => $adminId,
            'resolved_at' => now(),
        ]);

        return response()->json([
            'message' => 'Alert resolved successfully.',
            'data' => $alert->fresh('resolver:id,name,email'),
        ]);
    }
}
