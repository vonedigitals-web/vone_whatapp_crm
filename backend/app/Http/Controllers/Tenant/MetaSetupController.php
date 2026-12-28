<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\PhoneNumber;
use App\Models\WABA;
use App\Services\WhatsApp\EmbeddedSignupService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

class MetaSetupController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $wabas = WABA::where('tenant_id', $tenantId)
            ->with('phoneNumbers')
            ->get()
            ->map(function ($waba) {
                $waba->phone_numbers->each(function ($phone) {
                    $phone->verification_status = $phone->verified_at ? 'verified' : 'pending';
                });
                return $waba;
            });

        return response()->json(['data' => $wabas]);
    }

    public function embeddedSignup(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $request->validate([
            'code' => 'required|string',
        ]);

        try {
            $signupService = new EmbeddedSignupService();
            $result = $signupService->exchangeCodeForToken($request->code);

            $waba = WABA::create([
                'tenant_id'  => $tenantId,
                'waba_id'    => $result['waba_id'],
                'name'       => $result['waba_name'] ?? null,
                'token'      => Crypt::encryptString($result['access_token']),
                'status'     => 'connected',
            ]);

            if (!empty($result['phone_numbers'])) {
                foreach ($result['phone_numbers'] as $phone) {
                    PhoneNumber::create([
                        'tenant_id' => $tenantId,
                        'waba_id'   => $waba->id,
                        'phone_number' => $phone['display_phone_number'],
                        'phone_number_id' => $phone['id'],
                        'verified_at' => $phone['verified'] ? now() : null,
                    ]);
                }
            }

            return response()->json(['data' => $waba->load('phoneNumbers')], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to complete embedded signup.',
                'error'   => $e->getMessage(),
            ], 422);
        }
    }

    public function configureWebhook(Request $request, $wabaId)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $waba = WABA::where('id', $wabaId)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        try {
            $signupService = new EmbeddedSignupService();
            $token = $waba->token ? Crypt::decryptString($waba->token) : config('whatsapp.system_user_token');
            $callbackUrl = config('app.url') . '/webhook/whatsapp/' . $tenantId;
            $verifyToken = config('whatsapp.webhook_verify_token');
            $result = $signupService->registerWebhook($token, $waba->waba_id, $callbackUrl, $verifyToken);

            return response()->json(['data' => $result]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to configure webhook.',
                'error'   => $e->getMessage(),
            ], 422);
        }
    }

    public function verificationStatus(Request $request, $phoneNumberId)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $phone = PhoneNumber::where('id', $phoneNumberId)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        return response()->json([
            'data' => [
                'phone_number'         => $phone->phone_number,
                'verification_status'  => $phone->verified_at ? 'verified' : 'pending',
                'verified_at'          => $phone->verified_at,
            ],
        ]);
    }
}
