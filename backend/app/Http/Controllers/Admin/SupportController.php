<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminActivityLog;
use App\Models\Campaign;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\ImpersonationLog;
use App\Models\Template;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\Request;

class SupportController extends Controller
{
    public function globalSearch(Request $request)
    {
        $request->validate(['q' => 'required|string|min:1']);

        $query = $request->q;
        $type  = $request->input('type');

        $result = [
            'tenants'       => [],
            'users'         => [],
            'contacts'      => [],
            'conversations' => [],
            'templates'     => [],
            'campaigns'     => [],
        ];

        if (!$type || $type === 'tenants') {
            $result['tenants'] = Tenant::withoutGlobalScopes()
                ->where(function ($q) use ($query) {
                    $q->where('business_name', 'like', "%{$query}%")
                      ->orWhere('slug', 'like', "%{$query}%")
                      ->orWhere('phone_number', 'like', "%{$query}%")
                      ->orWhere('email', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'business_name', 'slug', 'phone_number', 'email', 'status']);
        }

        if (!$type || $type === 'tenants' || $type === 'users') {
            $result['users'] = User::withoutGlobalScopes()
                ->where(function ($q) use ($query) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhere('email', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'name', 'email', 'tenant_id']);
        }

        if (!$type || $type === 'contacts') {
            $result['contacts'] = Contact::withoutGlobalScopes()
                ->with('tenant:id,business_name')
                ->where(function ($q) use ($query) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhere('phone', 'like', "%{$query}%")
                      ->orWhere('email', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'name', 'phone', 'email', 'tenant_id']);
        }

        if (!$type || $type === 'conversations') {
            $result['conversations'] = Conversation::withoutGlobalScopes()
                ->with('tenant:id,business_name')
                ->where(function ($q) use ($query) {
                    $q->where('last_message_preview', 'like', "%{$query}%")
                      ->orWhere('status', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'tenant_id', 'status', 'last_message_preview', 'last_message_at']);
        }

        if (!$type || $type === 'templates') {
            $result['templates'] = Template::withoutGlobalScopes()
                ->with('tenant:id,business_name')
                ->where(function ($q) use ($query) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhere('category', 'like', "%{$query}%")
                      ->orWhere('status', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'tenant_id', 'name', 'category', 'status']);
        }

        if (!$type || $type === 'campaigns') {
            $result['campaigns'] = Campaign::withoutGlobalScopes()
                ->with('tenant:id,business_name')
                ->where(function ($q) use ($query) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhere('status', 'like', "%{$query}%");
                })
                ->take(10)
                ->get(['id', 'tenant_id', 'name', 'status']);
        }

        return response()->json([
            'data' => $result,
        ]);
    }

    public function impersonationLog()
    {
        $logs = ImpersonationLog::with(['admin:id,name,email', 'tenant:id,business_name'])
            ->orderByDesc('started_at')
            ->paginate(50);

        $items = collect($logs->items())->map(function ($log) {
            return [
                'id'         => $log->id,
                'admin'      => $log->admin ? ['id' => $log->admin->id, 'name' => $log->admin->name] : null,
                'tenant'     => $log->tenant ? ['id' => $log->tenant->id, 'name' => $log->tenant->business_name] : null,
                'reason'     => is_array($log->actions_performed) ? ($log->actions_performed['reason'] ?? null) : null,
                'expires_at' => $log->expires_at?->toIso8601String(),
                'created_at' => $log->started_at?->toIso8601String() ?? $log->created_at?->toIso8601String(),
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

    public function clearImpersonationLog()
    {
        $count = ImpersonationLog::count();
        ImpersonationLog::truncate();

        return response()->json([
            'success' => true,
            'message' => "Cleared {$count} impersonation logs.",
            'deleted_count' => $count,
        ]);
    }
}
