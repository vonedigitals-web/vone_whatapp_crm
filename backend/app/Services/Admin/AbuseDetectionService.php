<?php

namespace App\Services\Admin;

use App\Models\Tenant;
use App\Models\AbuseScore;
use App\Models\Alert;
use App\Models\Subscription;
use App\Models\AdminActivityLog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AbuseDetectionService
{
    /**
     * Compute and store the abuse score for one tenant.
     */
    public function scoreTenant(int $tenantId): AbuseScore
    {
        $signupRisk = $this->signupRisk($tenantId);
        $usageAnomaly = $this->usageAnomaly($tenantId);
        $behaviorRisk = $this->behaviorRisk($tenantId);

        $total = min(100, $signupRisk + $usageAnomaly + $behaviorRisk);

        $status = match (true) {
            $total >= config('platform.abuse.auto_suspend_threshold') => 'block',
            $total >= 61 => 'warn',
            $total >= 31 => 'watch',
            default => 'clean',
        };

        $score = AbuseScore::updateOrCreate(
            ['tenant_id' => $tenantId],
            [
                'total_score' => $total,
                'signup_risk' => $signupRisk,
                'usage_anomaly' => $usageAnomaly,
                'behavior_risk' => $behaviorRisk,
                'status' => $status,
                'last_calculated_at' => now(),
            ]
        );

        if ($status === 'block') {
            $this->blockTenant($tenantId, $total);
        } elseif ($status === 'warn') {
            // Alert admin to review.
            Alert::firstOrCreate(
                ['tenant_id' => $tenantId, 'category' => 'abuse', 'title' => 'Abuse risk detected'],
                ['severity' => 'warning', 'message' => "Tenant scored {$total}/100 abuse risk. Review required."]
            );
        }

        return $score;
    }

    /**
     * Score all tenants (used by hourly scheduled job).
     */
    public function scoreAll(): void
    {
        $tenantIds = Tenant::where('status', 'active')->pluck('id');
        foreach ($tenantIds as $id) {
            try {
                $this->scoreTenant($id);
            } catch (\Throwable $e) {
                Log::error('Abuse scoring failed for tenant', ['tenant_id' => $id, 'error' => $e->getMessage()]);
            }
        }
    }

    /**
     * Signup risk: disposable email, proxy IP, account age.
     */
    protected function signupRisk(int $tenantId): int
    {
        $tenant = Tenant::find($tenantId);
        if (!$tenant) {
            return 0;
        }

        $risk = 0;
        $emailDomain = strtolower(substr(strrchr($tenant->email, '@'), 1) ?: '');

        $disposableDomains = ['mailinator.com', 'guerrillamail.com', 'tempmail.com', 'yopmail.com', 'throwawaymail.com'];
        if (in_array($emailDomain, $disposableDomains, true)) {
            $risk += 30;
        }

        if ($tenant->created_at && $tenant->created_at->lt(now()->subMinutes(30)) && $tenant->last_login_at === null) {
            $risk += 10;
        }

        return min(40, $risk);
    }

    /**
     * Usage anomaly: unusual volume / all-fail sends.
     */
    protected function usageAnomaly(int $tenantId): int
    {
        $todayCount = DB::table('messages')->where('tenant_id', $tenantId)
            ->whereDate('created_at', today())->count();

        $avgDaily = DB::table('messages')->where('tenant_id', $tenantId)
            ->where('created_at', '>=', now()->subDays(30))
            ->count() / 30;

        if ($avgDaily > 0 && $todayCount > $avgDaily * 5) {
            return min(40, 10 + (int) ($todayCount / $avgDaily));
        }

        $failCount = DB::table('messages')->where('tenant_id', $tenantId)
            ->where('status', 'failed')
            ->whereDate('created_at', today())
            ->count();

        if ($todayCount > 50 && $failCount / max(1, $todayCount) > 0.8) {
            return 30;
        }

        return 0;
    }

    /**
     * Behavior risk: trial cycling, duplicate accounts.
     */
    protected function behaviorRisk(int $tenantId): int
    {
        $tenant = Tenant::find($tenantId);
        if (!$tenant) {
            return 0;
        }

        $risk = 0;

        $similarAccounts = Tenant::where('id', '!=', $tenantId)
            ->where(function ($q) use ($tenant) {
                $q->where('email', $tenant->email)
                  ->orWhere('phone', $tenant->phone);
            })
            ->count();

        if ($similarAccounts > 0) {
            $risk += 30;
        }

        // Repeatedly cancelled subscriptions = trial cycling signal.
        $cancelledCount = Subscription::where('tenant_id', $tenantId)
            ->where('status', 'cancelled')
            ->count();

        if ($cancelledCount >= 2) {
            $risk += 20;
        }

        return min(40, $risk);
    }

    /**
     * Hard block a tenant.
     */
    protected function blockTenant(int $tenantId, int $score): void
    {
        Tenant::where('id', $tenantId)->update(['status' => 'suspended']);

        Alert::create([
            'severity' => 'critical',
            'category' => 'abuse',
            'title' => 'Tenant auto-suspended (abuse)',
            'message' => "Tenant {$tenantId} auto-suspended after scoring {$score}/100. Review immediately.",
            'tenant_id' => $tenantId,
        ]);

        AdminActivityLog::create([
            'admin_id' => 0,
            'action' => 'tenant.abuse_auto_suspend',
            'entity_type' => 'tenant',
            'entity_id' => $tenantId,
            'details' => ['score' => $score],
        ]);

        Log::warning('Tenant auto-suspended for abuse', ['tenant_id' => $tenantId, 'score' => $score]);
    }
}