<?php

namespace App\Jobs\Broadcast;

use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\PhoneNumber;
use App\Models\Template;
use App\Models\WABA;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class SendBroadcastBatch implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 300;
    public array $backoff = [10, 30, 60];

    public function __construct(
        public int $broadcastId,
        public array $recipientIds = [], // broadcast_recipients IDs
        public array $variables = [],
    ) {}

    public function handle(WhatsAppAPIService $api): void
    {
        $broadcast = DB::table('broadcasts')->where('id', $this->broadcastId)->first();
        if (!$broadcast || in_array($broadcast->status, ['paused', 'completed', 'failed'])) {
            return;
        }

        $template = Template::withoutGlobalScopes()
            ->where('id', $broadcast->template_id)
            ->first();

        if (!$template || $template->status !== 'approved') {
            Log::warning('Broadcast blocked: template is not approved', ['broadcast_id' => $broadcast->id]);
            DB::table('broadcasts')->where('id', $broadcast->id)->update(['status' => 'failed']);
            return;
        }

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $broadcast->tenant_id)->first();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $broadcast->tenant_id)->where('is_primary', true)->first()
            ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $broadcast->tenant_id)->first();

        if (!$waba || !$phone) {
            Log::warning('Broadcast blocked: no WABA/Phone configured', ['broadcast_id' => $broadcast->id]);
            DB::table('broadcasts')->where('id', $broadcast->id)->update(['status' => 'failed']);
            return;
        }

        // Quality rating / Tier protection
        if ($phone->quality_rating === 'red' || in_array($phone->status, ['flagged', 'restricted', 'banned'])) {
            Log::warning('Broadcast paused: low phone quality rating', [
                'broadcast_id' => $broadcast->id,
                'phone'        => $phone->display_phone_number,
                'quality'      => $phone->quality_rating,
            ]);
            DB::table('broadcasts')->where('id', $broadcast->id)->update(['status' => 'paused']);
            return;
        }

        $subscription = \App\Models\Subscription::with('plan')
            ->where('tenant_id', $broadcast->tenant_id)
            ->where('status', 'active')
            ->latest()
            ->first();
        $plan = $subscription?->plan;
        $planQuota = $plan ? (int)$plan->message_quota : -1;

        $recipients = DB::table('broadcast_recipients')
            ->join('contacts', 'contacts.id', '=', 'broadcast_recipients.contact_id')
            ->where('broadcast_recipients.broadcast_id', $broadcast->id)
            ->whereIn('broadcast_recipients.id', $this->recipientIds)
            ->where('broadcast_recipients.status', 'pending')
            ->where('contacts.is_opted_out', false)
            ->select('broadcast_recipients.id as recipient_id', 'contacts.id as contact_id', 'contacts.name', 'contacts.phone')
            ->get();

        foreach ($recipients as $rec) {
            // Re-check pause/cancel status before each recipient
            $currentStatus = DB::table('broadcasts')->where('id', $broadcast->id)->value('status');
            if (in_array($currentStatus, ['paused', 'cancelled'])) {
                break;
            }

            // Enforce monthly plan message quota
            if ($plan && $planQuota > 0) {
                $monthStart = now()->startOfMonth();
                $sentThisMonth = DB::table('messages')
                    ->where('tenant_id', $broadcast->tenant_id)
                    ->where('direction', 'outbound')
                    ->where('created_at', '>=', $monthStart)
                    ->count();

                if ($sentThisMonth >= $planQuota) {
                    Log::warning("Broadcast #{$broadcast->id} paused: Monthly plan quota of {$planQuota} reached.");
                    DB::table('broadcasts')->where('id', $broadcast->id)->update([
                        'status' => 'paused',
                        'updated_at' => now(),
                    ]);
                    break;
                }
            }

            try {
                // Find or create conversation
                $conversation = Conversation::withoutGlobalScopes()->firstOrCreate(
                    [
                        'tenant_id'       => $broadcast->tenant_id,
                        'contact_id'      => $rec->contact_id,
                        'phone_number_id' => $phone->id,
                    ],
                    [
                        'status' => 'open',
                    ]
                );

                // Parse all variable placeholders {{1}}, {{2}}, etc. present in template body
                preg_match_all('/\{\{(\d+)\}\}/', $template->body_text ?? '', $matches);
                $varNumbers = !empty($matches[1]) ? array_unique($matches[1]) : [];

                // Build variable substitution
                $personalizedVars = [
                    1      => $rec->name ?: 'Customer',
                    '1'    => $rec->name ?: 'Customer',
                    'name' => $rec->name ?: 'Customer',
                ];

                foreach ($varNumbers as $vNum) {
                    $intNum = (int)$vNum;
                    if (!isset($personalizedVars[$intNum]) && !isset($personalizedVars[(string)$vNum])) {
                        $defaultVal = match ($intNum) {
                            1 => $rec->name ?: 'Customer',
                            2 => '25', // e.g. 25% discount percentage
                            3 => 'selected', // e.g. selected items
                            4 => 'FESTIVE25', // e.g. promo code
                            default => 'Special',
                        };
                        $personalizedVars[$intNum] = $defaultVal;
                        $personalizedVars[(string)$vNum] = $defaultVal;
                    }
                }

                if (!empty($this->variables)) {
                    $personalizedVars = array_merge($personalizedVars, $this->variables);
                }

                // Render body preview
                $renderedText = $template->body_text ?? "Template: {$template->name}";
                foreach ($personalizedVars as $idx => $val) {
                    if (is_scalar($val)) {
                        $renderedText = str_replace('{{' . $idx . '}}', (string)$val, $renderedText);
                    }
                }
                // Strip any remaining unreplaced {{...}} tags so user never sees raw syntax
                $renderedText = preg_replace('/\{\{\d+\}\}/', '', $renderedText);

                // Create message record
                $message = Message::create([
                    'tenant_id'         => $broadcast->tenant_id,
                    'conversation_id'   => $conversation->id,
                    'direction'         => 'outbound',
                    'type'              => 'template',
                    'content'           => [
                        'text'              => $renderedText,
                        'template_name'     => $template->name,
                        'template_category' => $template->category,
                        'variables'         => $personalizedVars,
                        // Store header so the inbox can render the image/video
                        'header_type'       => $template->header_type ?? 'none',
                        'header_content'    => $template->header_content ?? null,
                    ],
                    'status'            => 'pending',
                    'sender_type'       => 'system',
                    'is_template'       => true,
                    'template_name'     => $template->name,
                    'template_category' => $template->category,
                    'wamid'             => 'bcast-' . uniqid('', true),
                ]);

                // Send via Meta API
                $metaResponse = $api->sendTemplateMessage(
                    $waba,
                    $phone,
                    $rec->phone,
                    $template,
                    $personalizedVars
                );

                $wamid = $metaResponse['messages'][0]['id'] ?? $message->wamid;

                $message->update([
                    'wamid'   => $wamid,
                    'status'  => 'sent',
                    'sent_at' => now(),
                ]);

                DB::table('broadcast_recipients')->where('id', $rec->recipient_id)->update([
                    'message_id' => $message->id,
                    'status'     => 'sent',
                    'sent_at'    => now(),
                ]);

                DB::table('broadcasts')->where('id', $broadcast->id)->increment('sent_count');
                $costEstimate = match ($template->category) {
                    'marketing' => 1.13,
                    'utility'   => 0.13,
                    default     => 0.13,
                };
                DB::table('broadcasts')->where('id', $broadcast->id)->increment('cost', $costEstimate);

                if ($subscription) {
                    $subscription->increment('messages_used');
                }

            } catch (\Throwable $e) {
                $err = $e->getMessage();
                if (str_contains($err, '131042') || str_contains(strtolower($err), 'payment issue') || str_contains(strtolower($err), 'business eligibility')) {
                    $err = 'Meta Error 131042: Payment method required. Even for free/utility templates, Meta blocks sends until a Credit/Debit card is linked to your WABA in Meta Business Manager.';
                } elseif (str_contains($err, '131049') || str_contains(strtolower($err), 'rate limit') || str_contains(strtolower($err), 'message limit')) {
                    $err = 'Meta 24h limit reached (Tier limit). Add payment method & verify business on Meta to increase tier.';
                } elseif (str_contains($err, '131051') || str_contains(strtolower($err), 'template does not exist')) {
                    $err = 'Meta Error 131051: Template not found or not approved in this language on Meta.';
                } elseif (str_contains($err, '131026') || str_contains(strtolower($err), 'message undeliverable')) {
                    $err = 'Meta Error 131026: Phone number is not a valid WhatsApp user or is blocked.';
                }

                DB::table('broadcast_recipients')->where('id', $rec->recipient_id)->update([
                    'status'         => 'failed',
                    'failure_reason' => mb_substr($err, 0, 250),
                ]);
                DB::table('broadcasts')->where('id', $broadcast->id)->increment('failed_count');
                Log::error('Broadcast recipient failed', [
                    'broadcast_id' => $broadcast->id,
                    'recipient_id' => $rec->recipient_id,
                    'error'        => $e->getMessage(),
                ]);
            }

            // Stagger 1 second per message to respect rate limits
            usleep(1000000);
        }

        // Check if broadcast is complete
        $pendingCount = DB::table('broadcast_recipients')
            ->where('broadcast_id', $broadcast->id)
            ->where('status', 'pending')
            ->count();

        if ($pendingCount === 0) {
            DB::table('broadcasts')->where('id', $broadcast->id)->update([
                'status'       => 'completed',
                'completed_at' => now(),
            ]);
        }
    }
}
