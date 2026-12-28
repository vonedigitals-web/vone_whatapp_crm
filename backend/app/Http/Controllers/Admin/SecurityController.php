<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminActivityLog;
use App\Models\Admin;
use App\Models\AbuseScore;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class SecurityController extends Controller
{
    public function auditLog(Request $request)
    {
        $query = AdminActivityLog::with('admin:id,name,email');

        if ($request->filled('admin_id')) {
            $query->where('admin_id', $request->admin_id);
        }
        if ($request->filled('action')) {
            $query->where('action', 'like', '%' . $request->action . '%');
        }
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                  ->orWhere('ip_address', 'like', "%{$search}%")
                  ->orWhere('entity_type', 'like', "%{$search}%")
                  ->orWhereHas('admin', function ($aq) use ($search) {
                      $aq->where('name', 'like', "%{$search}%")
                         ->orWhere('email', 'like', "%{$search}%");
                  });
            });
        }
        if ($request->filled('from')) {
            $query->where('created_at', '>=', $request->from);
        }
        if ($request->filled('to')) {
            $query->where('created_at', '<=', $request->to);
        }

        $logs = $query->orderByDesc('created_at')->paginate($request->get('per_page', 50));

        // Pre-fetch all tenants linked in entity_id or details
        $tenantIds = collect($logs->items())->map(function ($l) {
            if ($l->entity_type === 'tenant' || str_contains($l->action, 'tenant')) {
                return (int) $l->entity_id;
            }
            if (is_array($l->details) && isset($l->details['tenant_id'])) {
                return (int) $l->details['tenant_id'];
            }
            return null;
        })->filter()->unique()->values();

        $tenants = Tenant::withoutGlobalScopes()
            ->whereIn('id', $tenantIds)
            ->get(['id', 'business_name', 'slug', 'status'])
            ->keyBy('id');

        $items = collect($logs->items())->map(function ($log) use ($tenants) {
            $action = (string) $log->action;
            $entityType = (string) ($log->entity_type ?? '');
            $entityId = $log->entity_id;
            $details = is_array($log->details) ? $log->details : (json_decode($log->details ?? '[]', true) ?: []);

            $resolvedTenantId = null;
            if ($entityType === 'tenant' && $entityId) {
                $resolvedTenantId = (int) $entityId;
            } elseif (isset($details['tenant_id'])) {
                $resolvedTenantId = (int) $details['tenant_id'];
            }

            $tenant = $resolvedTenantId && isset($tenants[$resolvedTenantId])
                ? $tenants[$resolvedTenantId]
                : null;

            $tenantName = $tenant ? ($tenant->business_name ?: $tenant->slug) : ($resolvedTenantId ? "Workspace #{$resolvedTenantId}" : null);

            // Clean action title, icon, category, and plain-English summary
            $title = $action;
            $category = 'system';
            $badgeColor = 'info';
            $icon = '📋';
            $summary = '';

            $actionLower = strtolower($action);

            if (str_contains($actionLower, 'impersonate')) {
                $title = 'Impersonated Workspace';
                $category = 'impersonation';
                $badgeColor = 'trial'; // Purple badge
                $icon = '🎭';
                $target = $tenantName ?: 'a tenant workspace';
                $summary = "Super Admin logged in as administrator to inspect {$target}";
            } elseif (str_contains($actionLower, 'login')) {
                $title = 'Admin Portal Login';
                $category = 'auth';
                $badgeColor = 'active'; // Green badge
                $icon = '🔑';
                $summary = 'Super Admin authenticated into the central management dashboard';
            } elseif (str_contains($actionLower, 'suspend')) {
                $title = 'Suspended Workspace';
                $category = 'tenant';
                $badgeColor = 'cancelled'; // Red badge
                $icon = '🚫';
                $target = $tenantName ?: "Tenant #{$entityId}";
                $summary = "Super Admin suspended access and operations for {$target}";
            } elseif (str_contains($actionLower, 'activate') || str_contains($actionLower, 'unlock')) {
                $title = 'Activated Workspace';
                $category = 'tenant';
                $badgeColor = 'active'; // Green badge
                $icon = '✅';
                $target = $tenantName ?: "Tenant #{$entityId}";
                $summary = "Super Admin activated and unlocked subscriptions for {$target}";
            } elseif (str_contains($actionLower, 'announcement')) {
                $title = 'System Announcement';
                $category = 'announcement';
                $badgeColor = 'pending'; // Amber badge
                $icon = '📢';
                $summary = 'Published or removed a platform broadcast announcement';
            } elseif (str_contains($actionLower, 'users')) {
                $title = 'User Accounts Action';
                $category = 'users';
                $badgeColor = 'info'; // Blue badge
                $icon = '👥';
                $summary = 'Managed or removed tenant user accounts';
            } elseif (str_contains($actionLower, 'settings') || str_contains($actionLower, 'flag')) {
                $title = 'Platform Settings Update';
                $category = 'settings';
                $badgeColor = 'open'; // Cyan/Sky badge
                $icon = '⚙️';
                $summary = 'Updated system configurations, integrations, or feature toggles';
            } else {
                $cleaned = ucwords(str_replace(['.', '_', '/', '-'], ' ', $action));
                $title = $cleaned ?: 'Administrative Action';
                $summary = "Performed system action {$action}";
            }

            return [
                'id'            => $log->id,
                'raw_action'    => $log->action,
                'title'         => $title,
                'category'      => $category,
                'icon'          => $icon,
                'badge_color'   => $badgeColor,
                'summary'       => $summary,
                'admin'         => $log->admin ? [
                    'id'    => $log->admin->id,
                    'name'  => $log->admin->name,
                    'email' => $log->admin->email,
                ] : [
                    'id'    => null,
                    'name'  => 'Super Admin',
                    'email' => null,
                ],
                'tenant_id'     => $resolvedTenantId,
                'tenant'        => $tenant ? [
                    'id'            => $tenant->id,
                    'business_name' => $tenant->business_name,
                    'slug'          => $tenant->slug,
                    'status'        => $tenant->status,
                ] : null,
                'entity_type'   => $entityType ?: ($resolvedTenantId ? 'tenant' : 'system'),
                'entity_id'     => $entityId ?? $resolvedTenantId,
                'details'       => $details,
                'ip_address'    => $log->ip_address ?: '—',
                'created_at'    => $log->created_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $logs->currentPage(),
                'last_page'    => $logs->lastPage(),
                'per_page'     => $logs->perPage(),
                'total'        => $logs->total(),
            ],
        ]);
    }

    public function abuseDetection()
    {
        $scores = AbuseScore::with('tenant:id,business_name,slug')
            ->orderByDesc('total_score')
            ->paginate(25);

        $items = collect($scores->items())->map(function ($s) {
            return [
                'id'         => $s->id,
                'tenant_id'  => $s->tenant_id,
                'severity'   => $s->status ?? 'low',
                'reasons'    => $s->review_notes ?? 'Anomaly in message pattern',
                'score'      => (int) $s->total_score,
                'period_key' => $s->created_at?->format('Y-m') ?? 'Current',
                'created_at' => $s->created_at?->toIso8601String() ?? now()->toIso8601String(),
            ];
        });

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $scores->currentPage(),
                'last_page'    => $scores->lastPage(),
                'per_page'     => $scores->perPage(),
                'total'        => $scores->total(),
            ],
        ]);
    }

    public function loginHistory(Request $request)
    {
        $query = AdminActivityLog::with('admin:id,name,email')
            ->where(function ($q) {
                $q->where('action', 'login')
                  ->orWhere('action', 'like', '%login%');
            });

        if ($request->filled('admin_id')) {
            $query->where('admin_id', $request->admin_id);
        }

        $history = $query->orderByDesc('created_at')->paginate($request->get('per_page', 50));

        return response()->json([
            'data' => $history->items(),
            'meta' => [
                'current_page' => $history->currentPage(),
                'last_page'    => $history->lastPage(),
                'per_page'     => $history->perPage(),
                'total'        => $history->total(),
            ],
        ]);
    }

    public function admins()
    {
        $admins = Admin::withCount('activityLogs')
            ->orderByDesc('created_at')
            ->paginate(25);

        return response()->json([
            'data' => $admins->items(),
            'meta' => [
                'current_page' => $admins->currentPage(),
                'last_page'    => $admins->lastPage(),
                'per_page'     => $admins->perPage(),
                'total'        => $admins->total(),
            ],
        ]);
    }

    public function storeAdmin(Request $request)
    {
        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|unique:admin_users,email',
            'password' => 'required|string|min:8|confirmed',
            'role'     => 'sometimes|string|in:owner,admin,support,auditor,readonly',
        ]);

        $validated['password_hash'] = Hash::make($validated['password']);
        unset($validated['password']);

        $admin = Admin::create($validated);

        return response()->json(['data' => $admin], 201);
    }

    public function updateAdmin(Request $request, $id)
    {
        $admin = Admin::findOrFail($id);

        $validated = $request->validate([
            'name'     => 'sometimes|string|max:255',
            'email'    => 'sometimes|email|unique:admin_users,email,' . $id,
            'password' => 'nullable|string|min:8',
            'role'     => 'sometimes|string|in:owner,admin,support,auditor,readonly',
            'is_active'=> 'boolean',
        ]);

        if (!empty($validated['password'])) {
            $validated['password_hash'] = Hash::make($validated['password']);
        }
        unset($validated['password']);

        $admin->update($validated);

        return response()->json(['data' => $admin]);
    }

    public function destroyAdmin($id)
    {
        $admin = Admin::findOrFail($id);

        if ($admin->id === auth('admin')->id()) {
            return response()->json(['message' => 'Cannot delete your own account.'], 422);
        }

        $admin->delete();

        return response()->json(['message' => 'Admin deleted.']);
    }

    public function clearAuditLog()
    {
        $count = AdminActivityLog::count();
        DB::table('admin_activity_log')->delete();

        return response()->json([
            'success' => true,
            'message' => "Cleared {$count} audit log entries.",
            'deleted_count' => $count,
        ]);
    }

    public function clearAbuseScores()
    {
        $count = AbuseScore::count();
        AbuseScore::truncate();

        return response()->json([
            'success' => true,
            'message' => "Cleared {$count} abuse detection records.",
            'deleted_count' => $count,
        ]);
    }
}
