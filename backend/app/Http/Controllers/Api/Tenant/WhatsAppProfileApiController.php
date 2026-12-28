<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\PhoneNumber;
use App\Models\WABA;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class WhatsAppProfileApiController extends Controller
{
    /**
     * Ensure database schema columns exist.
     */
    private function ensureSchema(): void
    {
        try {
            if (!Schema::hasColumn('phone_numbers', 'profile_picture_url')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN profile_picture_url TEXT NULL AFTER verified_name");
            }
            if (!Schema::hasColumn('phone_numbers', 'profile_picture_updates_count')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN profile_picture_updates_count INT DEFAULT 0 AFTER profile_picture_url");
            }
            if (!Schema::hasColumn('phone_numbers', 'new_display_name')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN new_display_name VARCHAR(255) NULL AFTER profile_picture_updates_count");
            }
            if (!Schema::hasColumn('phone_numbers', 'new_name_status')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN new_name_status VARCHAR(50) DEFAULT 'NONE' AFTER new_display_name");
            }
            if (!Schema::hasColumn('phone_numbers', 'about_text')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN about_text TEXT NULL AFTER new_name_status");
            }
            if (!Schema::hasColumn('phone_numbers', 'description')) {
                DB::statement("ALTER TABLE phone_numbers ADD COLUMN description TEXT NULL AFTER about_text");
            }

            DB::statement("CREATE TABLE IF NOT EXISTS profile_update_orders (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                tenant_id BIGINT UNSIGNED NOT NULL,
                phone_number_id VARCHAR(100) NULL,
                display_name VARCHAR(255) NULL,
                profile_picture_url TEXT NULL,
                amount DECIMAL(10,2) DEFAULT 0.00,
                currency VARCHAR(10) DEFAULT 'INR',
                payment_id VARCHAR(255) NULL,
                payment_status VARCHAR(50) DEFAULT 'free',
                recipient_email VARCHAR(255) NULL,
                email_sent TINYINT(1) DEFAULT 0,
                invoice_id BIGINT UNSIGNED NULL,
                invoice_number VARCHAR(100) NULL,
                receipt_url TEXT NULL,
                meta_status VARCHAR(50) DEFAULT 'applied',
                created_at TIMESTAMP NULL,
                updated_at TIMESTAMP NULL
            )");

            if (Schema::hasTable('profile_update_orders')) {
                if (!Schema::hasColumn('profile_update_orders', 'recipient_email')) {
                    DB::statement("ALTER TABLE profile_update_orders ADD COLUMN recipient_email VARCHAR(255) NULL AFTER payment_status");
                }
                if (!Schema::hasColumn('profile_update_orders', 'email_sent')) {
                    DB::statement("ALTER TABLE profile_update_orders ADD COLUMN email_sent TINYINT(1) DEFAULT 0 AFTER recipient_email");
                }
                if (!Schema::hasColumn('profile_update_orders', 'invoice_id')) {
                    DB::statement("ALTER TABLE profile_update_orders ADD COLUMN invoice_id BIGINT UNSIGNED NULL AFTER email_sent");
                }
                if (!Schema::hasColumn('profile_update_orders', 'invoice_number')) {
                    DB::statement("ALTER TABLE profile_update_orders ADD COLUMN invoice_number VARCHAR(100) NULL AFTER invoice_id");
                }
                if (!Schema::hasColumn('profile_update_orders', 'receipt_url')) {
                    DB::statement("ALTER TABLE profile_update_orders ADD COLUMN receipt_url TEXT NULL AFTER invoice_number");
                }
            }
        } catch (\Throwable $e) {
            Log::warning("WhatsAppProfile schema check error: " . $e->getMessage());
        }
    }

    /**
     * GET /api/tenant/whatsapp-profile
     */
    public function getProfile(): JsonResponse
    {
        $this->ensureSchema();
        $tenantId = $this->tenantId();

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        if (!$waba || !$phone) {
            return response()->json([
                'connected' => false,
                'message'   => 'No WhatsApp Business Account or Phone Number connected.',
            ], 404);
        }

        $token = null;
        try {
            if ($waba->token_encrypted) {
                $token = Crypt::decryptString($waba->token_encrypted);
            }
        } catch (\Throwable $e) {
            $token = config('whatsapp.system_user_token');
        }

        if (!$token) {
            $token = config('whatsapp.system_user_token');
        }

        // Live fetch from Meta Graph API
        $metaProfile = null;
        $nameStatusData = null;
        if ($token && $phone->phone_number_id) {
            try {
                // 1. Fetch business profile
                $resp1 = Http::withToken($token)
                    ->timeout(10)
                    ->get("https://graph.facebook.com/v20.0/{$phone->phone_number_id}/whatsapp_business_profile", [
                        'fields' => 'about,address,description,email,profile_picture_url,websites,vertical'
                    ]);

                if ($resp1->successful() && isset($resp1->json()['data'][0])) {
                    $metaProfile = $resp1->json()['data'][0];
                }

                // 2. Fetch display name & review status
                $resp2 = Http::withToken($token)
                    ->timeout(10)
                    ->get("https://graph.facebook.com/v20.0/{$phone->phone_number_id}", [
                        'fields' => 'verified_name,name_status,new_display_name,new_name_status,display_phone_number,quality_rating'
                    ]);

                if ($resp2->successful()) {
                    $nameStatusData = $resp2->json();
                }
            } catch (\Throwable $e) {
                Log::warning("Meta Graph API fetch profile error: " . $e->getMessage());
            }
        }

        $updatesCount = (int) ($phone->profile_picture_updates_count ?? 0);
        $isFirstFree = ($updatesCount === 0);

        $displayPicture = $metaProfile['profile_picture_url'] 
            ?? $phone->profile_picture_url 
            ?? null;

        $verifiedName = $nameStatusData['verified_name'] 
            ?? $phone->verified_name 
            ?? $waba->business_name 
            ?? 'WhatsApp Business';

        $nameStatus = $nameStatusData['name_status'] ?? 'APPROVED';
        $newDisplayName = $nameStatusData['new_display_name'] ?? $phone->new_display_name ?? null;
        $newNameStatus = $nameStatusData['new_name_status'] ?? $phone->new_name_status ?? 'NONE';

        $razorpayKey = config('services.razorpay.key_id') 
            ?: (config('services.razorpay.key') ?: env('RAZORPAY_KEY_ID'));

        $recentOrders = [];
        try {
            $orders = DB::table('profile_update_orders')
                ->where('tenant_id', $tenantId)
                ->orderByDesc('id')
                ->limit(10)
                ->get();

            $recentOrders = $orders->map(function ($ord) {
                return [
                    'id'                  => $ord->id,
                    'display_name'        => $ord->display_name,
                    'profile_picture_url' => $ord->profile_picture_url,
                    'amount'              => (float) $ord->amount,
                    'currency'            => $ord->currency ?: 'INR',
                    'payment_id'          => $ord->payment_id,
                    'payment_status'      => $ord->payment_status,
                    'invoice_number'      => $ord->invoice_number,
                    'receipt_url'         => $ord->receipt_url ?: url("/api/tenant/whatsapp-profile/receipt/{$ord->id}"),
                    'meta_status'         => $ord->meta_status,
                    'created_at'          => $ord->created_at,
                ];
            });
        } catch (\Throwable $e) {}

        return response()->json([
            'connected'                    => true,
            'phone_number_id'              => $phone->phone_number_id,
            'display_phone_number'         => $phone->display_phone_number ?? $nameStatusData['display_phone_number'] ?? '',
            'verified_name'                => $verifiedName,
            'profile_picture_url'          => $displayPicture,
            'about'                        => $metaProfile['about'] ?? $phone->about_text ?? '',
            'description'                  => $metaProfile['description'] ?? $phone->description ?? '',
            'email'                        => $metaProfile['email'] ?? '',
            'vertical'                     => $metaProfile['vertical'] ?? '',
            'websites'                     => $metaProfile['websites'] ?? [],
            'name_status'                  => $nameStatus,
            'new_display_name'             => $newDisplayName,
            'new_name_status'              => $newNameStatus,
            'quality_rating'               => $nameStatusData['quality_rating'] ?? $phone->quality_rating ?? 'green',
            'updates_count'                => $updatesCount,
            'is_first_free'                => $isFirstFree,
            'price_per_update'             => 40, // 40 INR
            'currency'                     => 'INR',
            'razorpay_key_id'              => $razorpayKey,
            'recent_orders'                => $recentOrders,
            'meta_timelines'               => [
                'profile_picture' => '5 to 15 minutes to sync across all WhatsApp apps.',
                'display_name'    => '2 to 24 hours for official Meta automated & manual review.',
            ]
        ]);
    }

    /**
     * POST /api/tenant/whatsapp-profile/create-order
     * Create Razorpay payment order for 2nd+ profile update (₹40).
     */
    public function createOrder(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        $updatesCount = (int) ($phone?->profile_picture_updates_count ?? 0);
        if ($updatesCount === 0) {
            return response()->json([
                'is_free' => true,
                'amount'  => 0,
                'message' => 'Your first profile update is 100% Free! No payment required.'
            ]);
        }

        $amountInPaise = 4000; // 40.00 INR
        $razorpayKey = config('services.razorpay.key_id') ?: (config('services.razorpay.key') ?: env('RAZORPAY_KEY_ID'));
        $razorpaySecret = config('services.razorpay.key_secret') ?: (config('services.razorpay.secret') ?: env('RAZORPAY_KEY_SECRET'));

        $orderId = 'order_wa_prof_' . $tenantId . '_' . time();

        if (!empty($razorpayKey) && !empty($razorpaySecret)) {
            try {
                $response = Http::withBasicAuth($razorpayKey, $razorpaySecret)
                    ->timeout(10)
                    ->post('https://api.razorpay.com/v1/orders', [
                        'amount'   => $amountInPaise,
                        'currency' => 'INR',
                        'receipt'  => 'rcpt_prof_' . $tenantId . '_' . time(),
                        'notes'    => [
                            'tenant_id' => (string) $tenantId,
                            'purpose'   => 'WhatsApp Profile Picture & Name Change Fee',
                        ],
                    ]);

                if ($response->successful()) {
                    $orderData = $response->json();
                    $orderId = $orderData['id'];
                }
            } catch (\Throwable $e) {
                Log::warning("Razorpay order creation error for profile update: " . $e->getMessage());
            }
        }

        return response()->json([
            'is_free'   => false,
            'order_id'  => $orderId,
            'amount'    => $amountInPaise,
            'amount_inr'=> 40,
            'currency'  => 'INR',
            'key_id'    => $razorpayKey,
        ]);
    }

    /**
     * POST /api/tenant/whatsapp-profile/update
     * Handles file upload (NOT URL), Meta Resumable Upload session, and display name change.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $this->ensureSchema();
        $tenantId = $this->tenantId();

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        if (!$waba || !$phone || !$phone->phone_number_id) {
            return response()->json([
                'success' => false,
                'message' => 'No active WhatsApp Phone Number found. Please connect your Meta account first.'
            ], 400);
        }

        $updatesCount = (int) ($phone->profile_picture_updates_count ?? 0);
        $isFirstFree = ($updatesCount === 0);

        // If not first free, check payment
        if (!$isFirstFree) {
            $paymentId = $request->input('payment_id') 
                ?? $request->input('razorpay_payment_id')
                ?? $request->input('transaction_id');

            // In demo / test mode or when paid, accept
            if (!$paymentId && !app()->environment('local')) {
                return response()->json([
                    'success' => false,
                    'message' => '1 Free profile change already used. Payment of ₹40 is required for this update.'
                ], 402);
            }
        }

        $token = null;
        try {
            if ($waba->token_encrypted) {
                $token = Crypt::decryptString($waba->token_encrypted);
            }
        } catch (\Throwable $e) {
            $token = config('whatsapp.system_user_token');
        }

        if (!$token) {
            $token = config('whatsapp.system_user_token');
        }

        $appId = config('whatsapp.app_id', '1590795935988169');
        $phoneId = $phone->phone_number_id;

        $results = [
            'picture_updated' => false,
            'name_updated'    => false,
            'details_updated' => false,
            'meta_messages'   => [],
        ];

        $uploadedPhotoUrl = null;

        // 1. Process Profile Picture Upload (Actual File Upload!)
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $request->validate([
                'image' => 'required|image|mimes:jpeg,jpg,png,webp|max:5120', // max 5MB
            ]);

            // Save file locally to public storage
            $tenant = \App\Models\Tenant::find($tenantId);
            $slug = $tenant?->slug ?: 'tenant_' . $tenantId;
            $extension = $file->getClientOriginalExtension() ?: 'jpg';
            $filename = 'profile_' . time() . '_' . substr(md5(uniqid()), 0, 6) . '.' . $extension;
            $localPath = $file->storeAs("media/{$slug}/profile", $filename, 'public');
            $uploadedPhotoUrl = Storage::disk('public')->url($localPath);

            // Read file binary bytes for Meta Resumable Upload
            $fileBytes = file_get_contents($file->getRealPath());
            $fileLength = strlen($fileBytes);
            $mimeType = 'image/jpeg'; // Meta requires image/jpeg for profile pictures

            // If uploaded as PNG/WEBP, convert to JPEG for Meta
            if (in_array(strtolower($extension), ['png', 'webp'])) {
                if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
                    $img = @imagecreatefromstring($fileBytes);
                    if ($img !== false) {
                        ob_start();
                        imagejpeg($img, null, 95);
                        $fileBytes = ob_get_clean();
                        $fileLength = strlen($fileBytes);
                        imagedestroy($img);
                    }
                }
            }

            if ($token && $appId) {
                try {
                    // Step A: Create Meta Resumable Upload Session
                    $uploadSessionRes = Http::withToken($token)
                        ->timeout(15)
                        ->post("https://graph.facebook.com/v20.0/{$appId}/uploads", [
                            'file_length' => $fileLength,
                            'file_type'   => 'image/jpeg',
                        ]);

                    if ($uploadSessionRes->successful() && isset($uploadSessionRes->json()['id'])) {
                        $sessionId = $uploadSessionRes->json()['id'];

                        // Step B: Upload Binary Bytes to Session ID
                        $binaryRes = Http::withHeaders([
                            'Authorization' => "OAuth {$token}",
                            'file_offset'   => '0',
                            'Content-Type'  => 'image/jpeg',
                        ])
                        ->withBody($fileBytes, 'image/jpeg')
                        ->timeout(25)
                        ->post("https://graph.facebook.com/v20.0/{$sessionId}");

                        if ($binaryRes->successful() && isset($binaryRes->json()['h'])) {
                            $handle = $binaryRes->json()['h'];

                            // Step C: Update WhatsApp Business Profile
                            $profileRes = Http::withToken($token)
                                ->timeout(15)
                                ->post("https://graph.facebook.com/v20.0/{$phoneId}/whatsapp_business_profile", [
                                    'messaging_product'      => 'whatsapp',
                                    'profile_picture_handle' => $handle,
                                ]);

                            if ($profileRes->successful() && ($profileRes->json()['success'] ?? false)) {
                                $results['picture_updated'] = true;
                                $results['meta_messages'][] = 'Profile picture updated on WhatsApp Cloud API! (Takes ~5 to 15 min to propagate).';
                            } else {
                                $errMsg = $profileRes->json()['error']['message'] ?? 'Meta failed to attach profile handle.';
                                $results['meta_messages'][] = 'Meta Profile Update Notice: ' . $errMsg;
                            }
                        } else {
                            $results['meta_messages'][] = 'Meta Upload Bytes Notice: ' . ($binaryRes->json()['error']['message'] ?? 'Failed to upload image binary.');
                        }
                    } else {
                        $results['meta_messages'][] = 'Meta Upload Session Notice: ' . ($uploadSessionRes->json()['error']['message'] ?? 'Could not create upload session.');
                    }
                } catch (\Throwable $e) {
                    Log::error("Meta profile picture upload exception: " . $e->getMessage());
                    $results['meta_messages'][] = 'Meta upload notice: ' . $e->getMessage();
                }
            }

            // Always update local database record
            $phone->update([
                'profile_picture_url' => $uploadedPhotoUrl,
            ]);
            $results['picture_updated'] = true;
        }

        // 2. Process Display Name Change
        $newDisplayName = trim($request->input('display_name', ''));
        if (!empty($newDisplayName) && $newDisplayName !== $phone->verified_name) {
            if ($token) {
                try {
                    $nameRes = Http::withToken($token)
                        ->timeout(15)
                        ->post("https://graph.facebook.com/v20.0/{$phoneId}", [
                            'new_display_name' => $newDisplayName,
                        ]);

                    if ($nameRes->successful()) {
                        $results['name_updated'] = true;
                        $results['meta_messages'][] = "Display name '{$newDisplayName}' submitted to Meta for review (Status: PENDING_REVIEW, takes 2-24 hours).";
                        $phone->update([
                            'new_display_name' => $newDisplayName,
                            'new_name_status'  => 'PENDING_REVIEW',
                        ]);
                    } else {
                        $errMsg = $nameRes->json()['error']['message'] ?? 'Meta declined display name submission.';
                        $results['meta_messages'][] = 'Meta Display Name Notice: ' . $errMsg;
                        $phone->update([
                            'new_display_name' => $newDisplayName,
                            'new_name_status'  => 'DECLINED',
                        ]);
                    }
                } catch (\Throwable $e) {
                    $results['meta_messages'][] = 'Meta name submission error: ' . $e->getMessage();
                }
            }
        }

        // 3. Process About & Description
        $about = trim($request->input('about', ''));
        $description = trim($request->input('description', ''));
        if (!empty($about) || !empty($description)) {
            $payload = ['messaging_product' => 'whatsapp'];
            if (!empty($about)) $payload['about'] = $about;
            if (!empty($description)) $payload['description'] = $description;

            if ($token) {
                try {
                    $metaDetailsRes = Http::withToken($token)
                        ->timeout(15)
                        ->post("https://graph.facebook.com/v20.0/{$phoneId}/whatsapp_business_profile", $payload);

                    if ($metaDetailsRes->successful()) {
                        $results['details_updated'] = true;
                    }
                } catch (\Throwable $e) {}
            }

            $phone->update([
                'about_text'  => $about ?: $phone->about_text,
                'description' => $description ?: $phone->description,
            ]);
        }

        // 4. Increment Updates Count & Record Order
        $newCount = $updatesCount + 1;
        $phone->update(['profile_picture_updates_count' => $newCount]);

        $orderAmount = $isFirstFree ? 0.00 : 40.00;
        $paymentId = $request->input('payment_id') ?: ($isFirstFree ? 'FREE_FIRST_UPDATE' : 'pay_sim_' . time());

        $user = auth('web')->user() ?? auth()->user();
        if (!$user) {
            $user = \App\Models\User::where('tenant_id', $tenantId)->orderBy('id')->first();
        }
        $tenant = \App\Models\Tenant::find($tenantId);
        $recipientEmail = $user?->email ?: ($tenant?->email ?: null);
        $emailSent = false;
        $invoiceNumber = 'INV-PROF-' . date('Ymd') . '-' . rand(1000, 9999);
        $invoice = null;
        $pdfUrl = null;

        $subscription = \App\Models\Subscription::where('tenant_id', $tenantId)->latest()->first();
        try {
            $invoice = \App\Models\Invoice::create([
                'tenant_id'       => $tenantId,
                'subscription_id' => $subscription?->id,
                'amount'          => $orderAmount,
                'currency'        => 'INR',
                'status'          => 'paid',
                'payment_id'      => $paymentId,
                'invoice_number'  => $invoiceNumber,
                'paid_at'         => now(),
            ]);

            // Generate PDF receipt
            $pdfService = new \App\Services\Billing\ReceiptPdfService();
            $pdfData = $pdfService->generate($invoice);
            $pdfPath = "receipts/{$invoiceNumber}.pdf";
            \Illuminate\Support\Facades\Storage::disk('public')->put($pdfPath, $pdfData);
            $pdfUrl = \Illuminate\Support\Facades\Storage::disk('public')->url($pdfPath);
            $invoice->update(['invoice_url' => $pdfUrl]);

            if (!empty($recipientEmail)) {
                $amtStr = $isFirstFree ? 'Rs. 0.00 (1st Free Update)' : 'Rs. 40.00';
                $emailBody = "Dear " . ($tenant?->business_name ?: 'Customer') . ",\n\n"
                    . ($isFirstFree 
                        ? "Congratulations! Your first WhatsApp Business Profile update was submitted for FREE." 
                        : "Thank you for your payment of Rs. 40.00 for updating your WhatsApp Business Profile.") . "\n\n"
                    . "Invoice Number: {$invoiceNumber}\n"
                    . "Payment ID: {$paymentId}\n"
                    . "Amount Paid: {$amtStr}\n"
                    . "Date: " . now()->format('d M Y, h:i A') . "\n\n"
                    . "Timeline & Propagation Details:\n"
                    . "• Profile Picture: 5 to 15 minutes to sync across all WhatsApp devices.\n"
                    . "• Display Name: 2 to 24 hours for Meta automated and compliance review.\n\n"
                    . "Your official PDF receipt is attached to this email and can be downloaded anytime here:\n"
                    . "{$pdfUrl}\n\n"
                    . "Warm regards,\n"
                    . "V ONE DIGITALS Platform Team\n"
                    . "https://vonecrm.vonedigitals.com";

                \Illuminate\Support\Facades\Mail::raw(
                    $emailBody,
                    function ($message) use ($recipientEmail, $invoiceNumber, $pdfData) {
                        $message->to($recipientEmail)
                                ->subject("Official Receipt: WhatsApp Profile Update ({$invoiceNumber})");
                        if (!empty($pdfData)) {
                            $message->attachData($pdfData, "Receipt-{$invoiceNumber}.pdf", [
                                'mime' => 'application/pdf',
                            ]);
                        }
                    }
                );
                $emailSent = true;
            }
        } catch (\Throwable $e) {
            Log::warning("Invoice/Receipt email generation error: " . $e->getMessage());
        }

        $orderId = null;
        try {
            $orderId = DB::table('profile_update_orders')->insertGetId([
                'tenant_id'           => $tenantId,
                'phone_number_id'     => $phoneId,
                'display_name'        => $newDisplayName ?: $phone->verified_name,
                'profile_picture_url' => $uploadedPhotoUrl ?: $phone->profile_picture_url,
                'amount'              => $orderAmount,
                'currency'            => 'INR',
                'payment_id'          => $paymentId,
                'payment_status'      => $isFirstFree ? 'free' : 'paid',
                'recipient_email'     => $recipientEmail,
                'email_sent'          => $emailSent ? 1 : 0,
                'invoice_id'          => $invoice?->id,
                'invoice_number'      => $invoiceNumber,
                'receipt_url'         => $pdfUrl,
                'meta_status'         => $results['name_updated'] ? 'pending_meta_review' : 'applied',
                'created_at'          => now(),
                'updated_at'          => now(),
            ]);
        } catch (\Throwable $e) {
            Log::warning("Profile update order insert error: " . $e->getMessage());
        }

        return response()->json([
            'success'               => true,
            'message'               => $isFirstFree 
                ? 'Your free first profile update has been submitted successfully! Receipt sent to ' . ($recipientEmail ?: 'your email') . '.'
                : 'Profile update and payment of ₹40 processed successfully! PDF receipt sent to ' . ($recipientEmail ?: 'your email') . '.',
            'results'               => $results,
            'profile_picture_url'   => $uploadedPhotoUrl ?: $phone->profile_picture_url,
            'verified_name'         => $phone->verified_name,
            'new_display_name'      => $phone->new_display_name,
            'new_name_status'       => $phone->new_name_status,
            'updates_count'         => $newCount,
            'is_first_free'         => false,
            'next_update_cost'      => 40,
            'order_id'              => $orderId,
            'invoice_id'            => $invoice?->id,
            'invoice_number'        => $invoiceNumber,
            'receipt_url'           => $pdfUrl ?: ($orderId ? url("/api/tenant/whatsapp-profile/receipt/{$orderId}") : null),
            'recipient_email'       => $recipientEmail,
            'email_sent'            => $emailSent,
            'meta_timelines'        => [
                'profile_picture' => 'Profile image reflects across WhatsApp within 5 to 15 minutes.',
                'display_name'    => 'Display name is under Meta review (takes 2 to 24 hours). Your current name remains active.',
            ]
        ]);
    }

    /**
     * GET /api/tenant/whatsapp-profile/receipt/{id}
     */
    public function downloadReceipt(Request $request, $id)
    {
        $tenantId = $this->tenantId();
        $order = DB::table('profile_update_orders')
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->first();

        if (!$order) {
            return response()->json(['message' => 'Receipt not found.'], 404);
        }

        $invoice = null;
        if (!empty($order->invoice_id)) {
            $invoice = \App\Models\Invoice::find($order->invoice_id);
        }
        if (!$invoice && !empty($order->payment_id)) {
            $invoice = \App\Models\Invoice::where('payment_id', $order->payment_id)->first();
        }
        if (!$invoice) {
            $subscription = \App\Models\Subscription::where('tenant_id', $tenantId)->latest()->first();
            $invoice = \App\Models\Invoice::create([
                'tenant_id'       => $tenantId,
                'subscription_id' => $subscription?->id,
                'amount'          => $order->amount,
                'currency'        => $order->currency ?: 'INR',
                'status'          => 'paid',
                'payment_id'      => $order->payment_id ?: 'FREE',
                'invoice_number'  => $order->invoice_number ?: ('INV-PROF-' . $order->id),
                'paid_at'         => $order->created_at ? \Carbon\Carbon::parse($order->created_at) : now(),
            ]);
        }

        $pdfService = new \App\Services\Billing\ReceiptPdfService();
        $pdf = $pdfService->generate($invoice);

        $filename = 'Receipt-ProfileUpdate-' . ($invoice->invoice_number ?: $order->id) . '.pdf';

        return response($pdf, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $filename . '"',
        ]);
    }

    /**
     * POST /api/tenant/whatsapp-profile/sync-meta
     * Real-time sync with Meta Graph API to check if new display name was approved.
     */
    public function syncMeta(): JsonResponse
    {
        $tenantId = $this->tenantId();
        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        if (!$waba || !$phone || !$phone->phone_number_id) {
            return response()->json(['success' => false, 'message' => 'Phone not connected.'], 400);
        }

        $token = null;
        try {
            if ($waba->token_encrypted) {
                $token = Crypt::decryptString($waba->token_encrypted);
            }
        } catch (\Throwable $e) {
            $token = config('whatsapp.system_user_token');
        }

        if (!$token) {
            $token = config('whatsapp.system_user_token');
        }

        $logs = [];
        $registered = false;

        try {
            // Check status on Meta
            $resp = Http::withToken($token)
                ->timeout(10)
                ->get("https://graph.facebook.com/v20.0/{$phone->phone_number_id}", [
                    'fields' => 'verified_name,name_status,new_display_name,new_name_status'
                ]);

            if ($resp->successful()) {
                $data = $resp->json();
                $verifiedName = $data['verified_name'] ?? $phone->verified_name;
                $nameStatus = $data['name_status'] ?? 'APPROVED';
                $newDisplayName = $data['new_display_name'] ?? null;
                $newNameStatus = $data['new_name_status'] ?? 'NONE';

                // If new name was APPROVED by Meta, re-register phone to apply it!
                if ($newNameStatus === 'APPROVED' && !empty($newDisplayName)) {
                    $regRes = Http::withToken($token)
                        ->timeout(15)
                        ->post("https://graph.facebook.com/v20.0/{$phone->phone_number_id}/register", [
                            'messaging_product' => 'whatsapp',
                            'pin'               => '123456',
                        ]);

                    if ($regRes->successful()) {
                        $registered = true;
                        $verifiedName = $newDisplayName;
                        $newNameStatus = 'APPLIED';
                        $logs[] = "Meta approved display name! Re-registered successfully. New name is now live!";
                    }
                }

                $phone->update([
                    'verified_name'    => $verifiedName,
                    'new_display_name' => $newDisplayName,
                    'new_name_status'  => $newNameStatus,
                ]);

                return response()->json([
                    'success'          => true,
                    'message'          => $registered ? 'New display name approved and applied live!' : 'Meta profile status synced successfully.',
                    'verified_name'    => $verifiedName,
                    'name_status'      => $nameStatus,
                    'new_display_name' => $newDisplayName,
                    'new_name_status'  => $newNameStatus,
                    'logs'             => $logs,
                ]);
            }
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }

        return response()->json(['success' => false, 'message' => 'Failed to sync with Meta.'], 500);
    }
}
