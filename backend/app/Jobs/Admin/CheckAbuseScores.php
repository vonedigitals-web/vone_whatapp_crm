<?php

namespace App\Jobs\Admin;

use App\Models\AbuseScore;
use App\Models\Tenant;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class CheckAbuseScores implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        $signupThreshold = config('platform.abuse.signup_risk_threshold', 30);
        $usageThreshold = config('platform.abuse.usage_anomaly_threshold', 40);
        $behaviorThreshold = config('platform.abuse.behavior_risk_threshold', 30);
        $suspendThreshold = config('platform.abuse.auto_suspend_threshold', 81);

        Tenant::withoutGlobalScopes()
            ->pluck('id')
            ->each(function (int $tenantId) use ($signupThreshold, $usageThreshold, $behaviorThreshold, $suspendThreshold) {
                $score = $this->calculate($tenantId, $signupThreshold, $usageThreshold, $behaviorThreshold);

                AbuseScore::withoutGlobalScopes()->updateOrCreate(
                    ['tenant_id' => $tenantId],
                    [
                        'total_score' => $score,
                        'signup_risk' => $signupThreshold,
                        'usage_anomaly' => $usageThreshold,
                        'behavior_risk' => $behaviorThreshold,
                        'status' => $this->statusFor($score),
                        'last_calculated_at' => now(),
                        'flagged_at' => $score >= $suspendThreshold ? now() : null,
                    ]
                );
            });
    }

    protected function calculate(int $tenantId, int $signup, int $usage, int $behavior): int
    {
        $messagesToday = DB::table('messages')
            ->where('tenant_id', $tenantId)
            ->whereDate('created_at', today())
            ->count();

        $usageScore = min(100, (int) ($messagesToday / 1000 * 20));

        return min(100, $signup + $usage + $usageScore);
    }

    protected function statusFor(int $score): string
    {
        if ($score >= 81) {
            return 'block';
        }

        if ($score >= 61) {
            return 'warn';
        }

        if ($score >= 41) {
            return 'watch';
        }

        return 'clean';
    }
}
