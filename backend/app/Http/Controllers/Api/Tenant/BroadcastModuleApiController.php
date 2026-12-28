<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Jobs\Broadcast\SendBroadcastBatch;
use App\Models\Contact;
use App\Models\Template;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BroadcastModuleApiController extends Controller
{
    /**
     * 1. POST /api/broadcasts — Create draft & snapshot recipients
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'         => 'required|string|max:150',
            'template_id'  => 'required|integer',
            'segment_id'   => 'nullable|integer',
            'contact_ids'  => 'nullable|array',
            'contact_ids.*'=> 'integer',
            'scheduled_at' => 'nullable|date',
            'variables'    => 'nullable|array',
        ]);

        // Rule: Only approved templates allowed
        $template = Template::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('id', $validated['template_id'])
            ->firstOrFail();

        if ($template->status !== 'approved') {
            return response()->json([
                'error'   => 'unapproved_template',
                'message' => 'Only approved WhatsApp templates can be broadcasted.',
            ], 422);
        }

        // Resolve Segment / specific contacts, STRICTLY excluding opted-out contacts
        $contactsQuery = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('is_opted_out', false)
            ->whereNull('deleted_at');

        if (!empty($validated['contact_ids'])) {
            $contactsQuery->whereIn('id', $validated['contact_ids']);
        } elseif (!empty($validated['segment_id'])) {
            $segment = DB::table('segments')
                ->where('tenant_id', $tenantId)
                ->where('id', $validated['segment_id'])
                ->first();

            if ($segment) {
                $rules = json_decode($segment->rules, true) ?? [];
                foreach ($rules as $rule) {
                    $field = $rule['field'] ?? null;
                    $op = $rule['op'] ?? 'equals';
                    $val = $rule['value'] ?? null;
                    if ($field === 'tag') {
                        $contactsQuery->whereExists(function ($sub) use ($val) {
                            $sub->select(DB::raw(1))
                                ->from('contact_tags')
                                ->join('tags', 'tags.id', '=', 'contact_tags.tag_id')
                                ->whereColumn('contact_tags.contact_id', 'contacts.id')
                                ->where('tags.name', $val);
                        });
                    } elseif ($field === 'last_contacted_at' && $op === 'within_days') {
                        $contactsQuery->where('last_contacted_at', '>=', now()->subDays((int)$val));
                    }
                }
            }
        }

        $contactIds = $contactsQuery->pluck('id')->all();
        if (empty($contactIds)) {
            return response()->json([
                'error'   => 'empty_audience',
                'message' => 'No eligible contacts match the selected audience. Please adjust your segment or contact selection.',
            ], 422);
        }

        // --- Subscription & Plan Message Quota Enforcement ---
        $user = $request->user();
        $userEmail = $user?->email;
        $isAdmin = ($userEmail === config('platform.admin_super_email', '')) && !empty($userEmail);

        if (!$isAdmin) {
            $subscription = DB::table('subscriptions')
                ->where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->latest()
                ->first();

            $periodEnd = $subscription?->current_period_end ? Carbon::parse($subscription->current_period_end) : null;
            $isSubExpired = $subscription && $periodEnd && $periodEnd->isPast();

            if (!$subscription || $isSubExpired) {
                return response()->json([
                    'error'   => 'subscription_expired',
                    'message' => 'Your platform subscription is expired or inactive. Please renew your plan in Billing to create or launch broadcasts.',
                ], 403);
            }

            $plan = $subscription ? DB::table('plans')->where('id', $subscription->plan_id)->first() : null;
            $planQuota = $plan ? (int)$plan->message_quota : -1;

            if ($plan && $planQuota > 0) {
                $monthStart = now()->startOfMonth();
                $sentThisMonth = DB::table('messages')
                    ->where('tenant_id', $tenantId)
                    ->where('direction', 'outbound')
                    ->where('created_at', '>=', $monthStart)
                    ->count();

                $remainingQuota = max(0, $planQuota - $sentThisMonth);

                if ($remainingQuota <= 0) {
                    return response()->json([
                        'error'           => 'plan_quota_exhausted',
                        'message'         => "Monthly message limit of {$planQuota} reached for your {$plan->name} plan ({$sentThisMonth} sent this month). Please upgrade your plan in Billing to send more messages.",
                        'remaining_quota' => 0,
                        'plan_quota'      => $planQuota,
                    ], 422);
                }

                if (count($contactIds) > $remainingQuota) {
                    return response()->json([
                        'error'           => 'plan_quota_exceeded',
                        'message'         => "Campaign audience (" . count($contactIds) . " contacts) exceeds your remaining monthly message quota ({$remainingQuota} remaining of {$planQuota} on {$plan->name} plan). Please upgrade your plan or target fewer contacts.",
                        'remaining_quota' => $remainingQuota,
                        'plan_quota'      => $planQuota,
                        'audience_count'  => count($contactIds),
                    ], 422);
                }
            }
        }

        $status = !empty($validated['scheduled_at']) ? 'scheduled' : 'draft';

        $broadcastId = DB::table('broadcasts')->insertGetId([
            'tenant_id'        => $tenantId,
            'name'             => $validated['name'],
            'template_id'      => $template->id,
            'segment_id'       => $validated['segment_id'] ?? null,
            'status'           => $status,
            'scheduled_at'     => $validated['scheduled_at'] ?? null,
            'total_recipients' => count($contactIds),
            'sent_count'       => 0,
            'delivered_count'  => 0,
            'read_count'       => 0,
            'failed_count'     => 0,
            'cost'             => 0.00,
            'created_at'       => now(),
            'updated_at'       => now(),
        ]);

        // Insert recipients
        $recipientRows = [];
        foreach ($contactIds as $cid) {
            $recipientRows[] = [
                'broadcast_id' => $broadcastId,
                'contact_id'   => $cid,
                'status'       => 'pending',
                'created_at'   => now(),
                'updated_at'   => now(),
            ];
        }

        foreach (array_chunk($recipientRows, 500) as $chunk) {
            DB::table('broadcast_recipients')->insert($chunk);
        }

        // If not scheduled, trigger immediate sending
        if (empty($validated['scheduled_at']) && count($contactIds) > 0) {
            $this->triggerBroadcastSending($tenantId, $broadcastId);
        }

        return response()->json([
            'success'          => true,
            'id'               => $broadcastId,
            'total_recipients' => count($contactIds),
        ], 201);
    }

    /**
     * 2. POST /api/broadcasts/{id}/schedule — Schedule broadcast
     */
    public function schedule(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'scheduled_at' => 'required|date|after:now',
        ]);

        $broadcast = DB::table('broadcasts')
            ->where('tenant_id', $this->tenantId($request))
            ->where('id', $id)
            ->first();

        if (!$broadcast) {
            return response()->json(['error' => 'not_found'], 404);
        }

        DB::table('broadcasts')->where('id', $id)->update([
            'status'       => 'scheduled',
            'scheduled_at' => $validated['scheduled_at'],
            'updated_at'   => now(),
        ]);

        return response()->json(['success' => true, 'message' => 'Broadcast scheduled.']);
    }

    /**
     * 3. POST /api/broadcasts/{id}/send-now — Launch immediate sending
     */
    public function sendNow(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcast = DB::table('broadcasts')
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->first();

        if (!$broadcast || in_array($broadcast->status, ['completed', 'sending'])) {
            return response()->json(['error' => 'invalid_status', 'message' => 'Broadcast is already sending or completed.'], 422);
        }

        // Subscription & Quota check before launching
        $user = $request->user();
        $userEmail = $user?->email;
        $isAdmin = ($userEmail === config('platform.admin_super_email', '')) && !empty($userEmail);

        if (!$isAdmin) {
            $subscription = DB::table('subscriptions')
                ->where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->latest()
                ->first();

            $periodEnd = $subscription?->current_period_end ? Carbon::parse($subscription->current_period_end) : null;
            $isSubExpired = $subscription && $periodEnd && $periodEnd->isPast();

            if (!$subscription || $isSubExpired) {
                return response()->json([
                    'error'   => 'subscription_expired',
                    'message' => 'Your platform subscription is expired or inactive. Please renew your plan in Billing to launch broadcasts.',
                ], 403);
            }

            $plan = $subscription ? DB::table('plans')->where('id', $subscription->plan_id)->first() : null;
            $planQuota = $plan ? (int)$plan->message_quota : -1;

            if ($plan && $planQuota > 0) {
                $monthStart = now()->startOfMonth();
                $sentThisMonth = DB::table('messages')
                    ->where('tenant_id', $tenantId)
                    ->where('direction', 'outbound')
                    ->where('created_at', '>=', $monthStart)
                    ->count();

                $remainingQuota = max(0, $planQuota - $sentThisMonth);

                if ($remainingQuota <= 0) {
                    return response()->json([
                        'error'           => 'plan_quota_exhausted',
                        'message'         => "Monthly message limit reached ({$planQuota}/{$planQuota} used on {$plan->name} plan). Please upgrade your plan in Billing to launch this broadcast.",
                        'remaining_quota' => 0,
                        'plan_quota'      => $planQuota,
                    ], 422);
                }
            }
        }

        $contacts = $this->triggerBroadcastSending($tenantId, $id);

        return response()->json([
            'success'  => true,
            'message'  => 'Broadcast dispatch started.',
            'contacts' => $contacts,
        ]);
    }

    /**
     * Helper to trigger broadcast sending
     */
    public function triggerBroadcastSending(int $tenantId, int $id): int
    {
        DB::table('broadcasts')->where('id', $id)->update([
            'status'     => 'sending',
            'started_at' => now(),
            'updated_at' => now(),
        ]);

        // Fetch pending recipient IDs
        $recipientIds = DB::table('broadcast_recipients')
            ->where('broadcast_id', $id)
            ->where('status', 'pending')
            ->pluck('id')
            ->all();

        $batches = array_chunk($recipientIds, 50);

        foreach ($batches as $i => $batchIds) {
            SendBroadcastBatch::dispatch($id, $batchIds)
                ->onQueue('whatsapp')
                ->delay(now()->addSeconds($i * 2));
        }

        return count($recipientIds);
    }

    /**
     * 4. GET /api/broadcasts — List broadcasts with stats
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcasts = DB::table('broadcasts')
            ->where('broadcasts.tenant_id', $tenantId)
            ->leftJoin('templates', 'templates.id', '=', 'broadcasts.template_id')
            ->leftJoin('segments', 'segments.id', '=', 'broadcasts.segment_id')
            ->select(
                'broadcasts.*',
                DB::raw('broadcasts.total_recipients as total_contacts'),
                'templates.name as template_name',
                'templates.category as template_category',
                'segments.name as segment_name'
            )
            ->orderByDesc('broadcasts.created_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json($broadcasts);
    }

    /**
     * 5. GET /api/broadcasts/{id} — Detail with recipient breakdown
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcast = DB::table('broadcasts')
            ->where('broadcasts.tenant_id', $tenantId)
            ->where('broadcasts.id', $id)
            ->leftJoin('templates', 'templates.id', '=', 'broadcasts.template_id')
            ->leftJoin('segments', 'segments.id', '=', 'broadcasts.segment_id')
            ->select(
                'broadcasts.*',
                'templates.name as template_name',
                'templates.category as template_category',
                'templates.body_text as template_body',
                'segments.name as segment_name'
            )
            ->first();

        if (!$broadcast) {
            return response()->json(['error' => 'not_found'], 404);
        }

        $recipients = DB::table('broadcast_recipients')
            ->join('contacts', 'contacts.id', '=', 'broadcast_recipients.contact_id')
            ->where('broadcast_recipients.broadcast_id', $id)
            ->select(
                'broadcast_recipients.*',
                'contacts.name as contact_name',
                'contacts.phone as contact_phone'
            )
            ->paginate($request->integer('per_page', 50));

        $campaignData = [
            'id'              => $broadcast->id,
            'name'            => $broadcast->name,
            'status'          => $broadcast->status,
            'template_id'     => $broadcast->template_id,
            'template'        => [
                'id'       => $broadcast->template_id,
                'name'     => $broadcast->template_name,
                'category' => $broadcast->template_category,
            ],
            'scheduled_at'    => $broadcast->scheduled_at,
            'started_at'      => $broadcast->started_at ?? null,
            'total_contacts'  => $broadcast->total_recipients,
            'sent_count'      => (int) ($broadcast->sent_count ?? 0),
            'delivered_count' => (int) ($broadcast->delivered_count ?? 0),
            'read_count'      => (int) ($broadcast->read_count ?? 0),
            'failed_count'    => (int) ($broadcast->failed_count ?? 0),
            'cost'            => (float) ($broadcast->cost ?? 0.00),
            'progress'        => [
                'sent'  => (int) ($broadcast->sent_count ?? 0),
                'total' => (int) ($broadcast->total_recipients ?? 0),
            ],
        ];

        return response()->json([
            'broadcast'  => $broadcast,
            'campaign'   => $campaignData,
            'data'       => $campaignData,
            'recipients' => $recipients,
        ]);
    }

    /**
     * 6. POST /api/broadcasts/{id}/pause — Pause or cancel sending
     */
    public function pause(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcast = DB::table('broadcasts')
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->first();

        if (!$broadcast) {
            return response()->json(['error' => 'not_found', 'message' => 'Broadcast not found.'], 404);
        }

        $allowedStatuses = ['sending', 'running', 'scheduled', 'paused'];
        if (!in_array($broadcast->status, $allowedStatuses)) {
            return response()->json([
                'error'   => 'not_stoppable',
                'message' => "Cannot stop a broadcast with status: {$broadcast->status}.",
            ], 422);
        }

        // The broadcasts.status enum allows: draft, scheduled, sending, completed, failed, paused.
        $wasScheduled = $broadcast->status === 'scheduled';
        $newStatus = 'paused';

        DB::table('broadcasts')->where('id', $id)->update([
            'status'     => $newStatus,
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => $wasScheduled ? 'Broadcast cancelled.' : 'Broadcast paused.',
            'status'  => $newStatus,
        ]);
    }

    /**
     * Delete a broadcast campaign and its recipients.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcast = DB::table('broadcasts')
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->first();

        if (!$broadcast) {
            return response()->json(['error' => 'not_found', 'message' => 'Broadcast not found.'], 404);
        }

        if (in_array($broadcast->status, ['sending', 'running'])) {
            return response()->json(['error' => 'invalid_status', 'message' => 'Cannot delete a broadcast that is currently sending. Stop it first.'], 422);
        }

        DB::table('broadcast_recipients')->where('broadcast_id', $id)->delete();
        DB::table('broadcasts')->where('tenant_id', $tenantId)->where('id', $id)->delete();

        return response()->json(['success' => true, 'message' => 'Broadcast deleted.']);
    }

    /**
     * Retry failed recipients of a broadcast.
     */
    public function retryFailed(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $broadcast = DB::table('broadcasts')
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->first();

        if (!$broadcast) {
            return response()->json(['error' => 'not_found', 'message' => 'Broadcast not found.'], 404);
        }

        if (in_array($broadcast->status, ['sending', 'running'])) {
            return response()->json(['error' => 'invalid_status', 'message' => 'Broadcast is currently sending.'], 422);
        }

        $failedIds = DB::table('broadcast_recipients')
            ->where('broadcast_id', $id)
            ->where('status', 'failed')
            ->pluck('id')
            ->all();

        if (empty($failedIds)) {
            return response()->json(['success' => true, 'message' => 'No failed recipients to retry.', 'contacts' => 0]);
        }

        DB::table('broadcast_recipients')
            ->whereIn('id', $failedIds)
            ->update([
                'status' => 'pending',
                'failure_reason' => null,
                'updated_at' => now(),
            ]);

        // Recompute failed_count
        $failedCount = DB::table('broadcast_recipients')
            ->where('broadcast_id', $id)
            ->where('status', 'failed')
            ->count();
        DB::table('broadcasts')->where('id', $id)->update([
            'failed_count' => $failedCount,
            'status' => 'sending',
            'updated_at' => now(),
        ]);

        $contacts = $this->triggerBroadcastSending($tenantId, $id);

        return response()->json([
            'success' => true,
            'message' => 'Retry started.',
            'contacts' => $contacts,
        ]);
    }
}
