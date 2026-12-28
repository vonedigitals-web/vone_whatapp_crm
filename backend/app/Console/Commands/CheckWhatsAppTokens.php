<?php

namespace App\Console\Commands;

use App\Models\WABA;
use App\Services\WhatsApp\EmbeddedSignupService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CheckWhatsAppTokens extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'whatsapp:check-tokens {--tenant= : Specific tenant ID to check}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Verify and refresh health of all stored Meta WhatsApp access tokens';

    /**
     * Execute the console command.
     */
    public function handle(EmbeddedSignupService $signupService): int
    {
        $this->info('Starting WhatsApp token health verification...');

        $query = WABA::withoutGlobalScopes();
        $tenantId = $this->option('tenant');

        if ($tenantId) {
            $query->where('tenant_id', $tenantId);
        }

        $wabas = $query->get();

        if ($wabas->isEmpty()) {
            $this->warn('No WABA records found to check.');
            return Command::SUCCESS;
        }

        $headers = ['Tenant ID', 'WABA ID', 'Business Name', 'Status', 'Expires In'];
        $rows = [];

        foreach ($wabas as $waba) {
            $this->line("Checking WABA {$waba->waba_id} (Tenant {$waba->tenant_id})...");
            $result = $signupService->checkAndRefreshToken($waba);

            $expiresText = 'Never (System / Permanent)';
            if (!empty($result['expires_at'])) {
                $expiresText = $result['expires_at'];
            } elseif (!$result['valid']) {
                $expiresText = 'N/A';
            }

            $rows[] = [
                $waba->tenant_id,
                $waba->waba_id,
                $waba->business_name ?? 'N/A',
                $result['status'] ?? 'unknown',
                $expiresText,
            ];

            if (!$result['valid']) {
                Log::warning("WhatsApp token invalid for tenant {$waba->tenant_id}, WABA {$waba->waba_id}", $result);

                try {
                    \App\Models\Alert::create([
                        'tenant_id'   => $waba->tenant_id,
                        'severity'    => 'critical',
                        'category'    => 'whatsapp',
                        'title'       => "WhatsApp Token Disconnected (Tenant #{$waba->tenant_id})",
                        'message'     => "WABA {$waba->waba_id} (" . ($waba->business_name ?? 'Account') . ") token is invalid or was revoked by Meta: " . ($result['message'] ?? 'Check Meta permissions.'),
                        'is_read'     => false,
                        'is_resolved' => false,
                    ]);
                } catch (\Throwable $e) {
                    // ignore if table not yet migrated
                }
            }
        }

        $this->table($headers, $rows);
        $this->info('WhatsApp token check complete.');

        return Command::SUCCESS;
    }
}
