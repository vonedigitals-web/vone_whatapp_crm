<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AssignmentRule;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class TeamController extends Controller
{
    /**
     * List all team members with conversation workload and online status.
     */
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $users = User::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->withCount(['conversations' => function ($q) {
                $q->where('status', 'open');
            }])
            ->orderBy('name')
            ->get();

        return response()->json([
            'data'  => $users,
            'users' => $users,
        ]);
    }

    /**
     * Invite / create new team member with role.
     */
    public function store(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $currentUser = auth('web')->user() ?? auth()->user();
        if ($currentUser && !in_array($currentUser->role ?? 'admin', ['admin', 'manager'])) {
            return response()->json(['message' => 'Unauthorized: Only admins and managers can invite team members.'], 403);
        }

        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|unique:users,email',
            'password' => 'nullable|string|min:8',
            'role'     => 'required|in:admin,manager,agent',
        ]);

        $user = User::create([
            'tenant_id'     => $tenantId,
            'name'          => $validated['name'],
            'email'         => $validated['email'],
            'password_hash' => Hash::make($validated['password'] ?? Str::random(16)),
            'role'          => $validated['role'] ?? 'agent',
            'is_online'     => true,
            'is_active'     => true,
        ]);

        return response()->json([
            'data'    => $user,
            'message' => 'Team member invited successfully.',
        ], 201);
    }

    /**
     * Update team member details or role.
     */
    public function update(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $user = User::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $validated = $request->validate([
            'name'          => 'sometimes|string|max:255',
            'email'         => 'sometimes|email|unique:users,email,' . $id,
            'password'      => 'nullable|string|min:8',
            'role'          => 'sometimes|in:admin,manager,agent',
            'is_online'     => 'sometimes|boolean',
            'working_hours' => 'nullable|array',
            'is_active'     => 'sometimes|boolean',
        ]);

        if (!empty($validated['password'])) {
            $validated['password_hash'] = Hash::make($validated['password']);
            unset($validated['password']);
        }

        $user->update($validated);

        return response()->json([
            'data'    => $user,
            'message' => 'Team member updated successfully.',
        ]);
    }

    /**
     * Toggle online/offline status for agent.
     */
    public function toggleOnlineStatus(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $user = User::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $newStatus = !$user->is_online;
        $user->update(['is_online' => $newStatus]);

        return response()->json([
            'id'        => $user->id,
            'is_online' => $newStatus,
            'message'   => $newStatus ? 'Agent is now Online.' : 'Agent is now Offline.',
        ]);
    }

    /**
     * Get auto-assignment rules.
     */
    public function getAssignmentRules(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $rule = AssignmentRule::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        return response()->json($rule ?? [
            'strategy'  => 'round_robin',
            'is_active' => true,
        ]);
    }

    /**
     * Update auto-assignment rules.
     */
    public function updateAssignmentRules(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'strategy'  => 'required|in:round_robin,load_balance,manual',
            'is_active' => 'required|boolean',
        ]);

        $rule = AssignmentRule::withoutGlobalScopes()->updateOrCreate(
            ['tenant_id' => $tenantId],
            $validated
        );

        return response()->json([
            'data'    => $rule,
            'message' => 'Assignment rules saved successfully.',
        ]);
    }

    /**
     * Remove a team member.
     */
    public function destroy(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $user = User::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $user->delete();

        return response()->json(['message' => 'Team member removed successfully.']);
    }
}
