<?php

namespace App\Jobs\Campaign;

use App\Models\Campaign;
use App\Models\Segment;
use App\Models\Template;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;

class SendCampaignBatch implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 120;
    public array $backoff = [10, 30, 60];

    public function __construct(
        public int $campaignId,
        public array $contactIds = [],
    ) {}

    public function handle(WhatsAppAPIService $api): void
    {
        $campaign = Campaign::find($this->campaignId);
        if (!$campaign || $campaign->status === 'paused' || $campaign->status === 'completed') {
            return;
        }

        $template = Template::find($campaign->template_id);
        if (!$template || $template->status !== 'approved') {
            Log::warning('Campaign send blocked: template not approved', ['campaign_id' => $campaign->id]);
            $campaign->update(['status' => 'failed']);
            return;
        }

        $waba = WABA::where('tenant_id', $campaign->tenant_id)->first();
        $phone = PhoneNumber::where('tenant_id', $campaign->tenant_id)->where('is_primary', true)->first();

        if (!$waba || !$phone) {
            Log::warning('Campaign send blocked: no WABA/phone configured', ['campaign_id' => $campaign->id]);
            return;
        }

        // Tier / Quality rating check: Throttle or pause if phone quality is RED or flagged
        if ($phone->quality_rating === 'red' || in_array($phone->status, ['flagged', 'restricted', 'banned'])) {
            Log::warning('Campaign paused due to low phone quality rating or restriction', [
                'campaign_id' => $campaign->id,
                'phone_number_id' => $phone->phone_number_id,
                'quality_rating' => $phone->quality_rating,
                'status' => $phone->status,
            ]);

            $campaign->update(['status' => 'paused']);

            try {
                \App\Models\Alert::create([
                    'tenant_id'   => $campaign->tenant_id,
                    'severity'    => 'warning',
                    'category'    => 'whatsapp',
                    'title'       => "Campaign #{$campaign->id} Auto-Paused: Low Quality Rating",
                    'message'     => "Campaign '{$campaign->name}' was paused because phone number {$phone->display_phone_number} has dropped to 'RED' quality rating on Meta.",
                    'is_read'     => false,
                    'is_resolved' => false,
                ]);
            } catch (\Throwable $e) {}

            return;
        }

        $sleepSeconds = 1;

        foreach ($this->contactIds as $contactId) {
            $contact = Contact::find($contactId);
            if (!$contact) {
                continue;
            }

            $key = 'campaign:' . $campaign->id . ':' . $contact->id;
            if (RateLimiter::tooManyAttempts($key, 1)) {
                continue;
            }
            RateLimiter::hit($key, 60);

            try {
                $convId = $this->ensureConversation($campaign, $contact, $phone);
                $renderedText = $template->body_text ?? "Template: {$template->name}";
                $vars = $this->buildVariables($contact, $template);
                foreach ($vars['body'] ?? [] as $idx => $val) {
                    $renderedText = str_replace('{{' . ($idx + 1) . '}}', (string)$val, $renderedText);
                }

                $message = Message::create([
                    'conversation_id'   => $convId,
                    'tenant_id'         => $campaign->tenant_id,
                    'wamid'             => 'pending-' . uniqid('', true),
                    'direction'         => 'outbound',
                    'type'              => 'template',
                    'content'           => [
                        'text'              => $renderedText,
                        'template_name'     => $template->name,
                        'template_category' => $template->category,
                    ],
                    'status'            => 'pending',
                    'sender_type'       => 'system',
                    'is_template'       => true,
                    'template_name'     => $template->name,
                    'template_category' => $template->category,
                ]);

                $response = $api->sendTemplateMessage(
                    $waba,
                    $phone,
                    $contact->phone,
                    $template,
                    $vars
                );

                $message->update([
                    'wamid'   => $response['messages'][0]['id'] ?? $message->wamid,
                    'status'  => 'sent',
                    'sent_at' => now(),
                ]);

                Conversation::where('id', $convId)->update([
                    'last_message_at'      => now(),
                    'last_message_preview' => substr($renderedText, 0, 100),
                ]);

                $campaign->increment('sent_count');
                $campaign->increment('cost', $this->estimateCost($template->category, $contact->phone));
            } catch (\Throwable $e) {
                $campaign->increment('failed_count');
                Log::error('Campaign message failed', [
                    'campaign_id' => $campaign->id,
                    'contact_id' => $contact->id,
                    'error' => $e->getMessage(),
                ]);
            }

            // Respect Meta per-WABA sending limits.
            usleep(1000000); // 1 message per second per batch
        }

        if ($campaign->sent_count + $campaign->failed_count >= $campaign->total_contacts) {
            $campaign->update(['status' => 'completed', 'completed_at' => now()]);
        }
    }

    protected function ensureConversation(Campaign $campaign, Contact $contact, PhoneNumber $phone): int
    {
        $conversation = Conversation::firstOrCreate(
            [
                'tenant_id' => $campaign->tenant_id,
                'contact_id' => $contact->id,
                'phone_number_id' => $phone->id,
            ],
            [
                'status' => 'open',
                'customer_service_window' => now()->addHours(24),
            ]
        );

        return $conversation->id;
    }

    protected function buildVariables(Contact $contact, Template $template): array
    {
        return [
            1 => $contact->name ?: 'Customer',
            '1' => $contact->name ?: 'Customer',
            '{{1}}' => $contact->name ?: 'Customer',
            'name' => $contact->name ?: 'Customer',
            2 => now()->format('d M Y, h:i A'),
            '2' => now()->format('d M Y, h:i A'),
            '{{2}}' => now()->format('d M Y, h:i A'),
        ];
    }

    protected function estimateCost(string $category, string $phone): float
    {
        // Approximate Meta per-message pricing (INR).
        return match ($category) {
            'marketing' => 1.13,
            'utility' => 0.13,
            'authentication' => 0.05,
            default => 0.13,
        };
    }

    public function failed(\Throwable $e): void
    {
        Campaign::where('id', $this->campaignId)->update(['status' => 'failed']);
        Log::error('Campaign batch failed', ['campaign_id' => $this->campaignId, 'error' => $e->getMessage()]);
    }
}