<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Tenant;
use App\Models\User;
use App\Services\Billing\ReceiptPdfService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class WhatsAppProfileAdminController extends Controller
{
    /**
     * GET /api/admin/profile-changes
     */
    public function index(Request $request): JsonResponse
    {
        // Ensure table exists
        if (!Schema::hasTable('profile_update_orders')) {
            return response()->json([
                'stats' => [
                    'total_changes'  => 0,
                    'unique_members' => 0,
                    'paid_changes'   => 0,
                    'free_changes'   => 0,
                    'total_revenue'  => 0,
                    'emails_sent'    => 0,
                ],
                'data' => [],
            ]);
        }

        $perPage = max(1, min(100, (int) $request->input('per_page', 20)));

        $query = DB::table('profile_update_orders')
            ->leftJoin('tenants', 'profile_update_orders.tenant_id', '=', 'tenants.id')
            ->select([
                'profile_update_orders.*',
                'tenants.business_name as tenant_name',
                'tenants.email as tenant_email',
                'tenants.slug as tenant_slug',
            ]);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('tenants.business_name', 'like', "%{$search}%")
                  ->orWhere('tenants.email', 'like', "%{$search}%")
                  ->orWhere('profile_update_orders.display_name', 'like', "%{$search}%")
                  ->orWhere('profile_update_orders.phone_number_id', 'like', "%{$search}%")
                  ->orWhere('profile_update_orders.payment_id', 'like', "%{$search}%");
            });
        }

        $stats = [
            'total_changes'  => DB::table('profile_update_orders')->count(),
            'unique_members' => DB::table('profile_update_orders')->distinct('tenant_id')->count('tenant_id'),
            'paid_changes'   => DB::table('profile_update_orders')->where('amount', '>', 0)->count(),
            'free_changes'   => DB::table('profile_update_orders')->where('amount', '<=', 0)->count(),
            'total_revenue'  => (float) DB::table('profile_update_orders')->where('payment_status', 'paid')->sum('amount'),
            'emails_sent'    => Schema::hasColumn('profile_update_orders', 'email_sent') 
                ? DB::table('profile_update_orders')->where('email_sent', 1)->count() 
                : 0,
        ];

        $paginated = $query->orderByDesc('profile_update_orders.id')->paginate($perPage);

        // Map items and attach invoice download URLs
        $items = collect($paginated->items())->map(function ($item) {
            $invoice = null;
            if (!empty($item->invoice_id)) {
                $invoice = Invoice::find($item->invoice_id);
            }
            if (!$invoice && !empty($item->payment_id)) {
                $invoice = Invoice::where('payment_id', $item->payment_id)->first();
            }
            if (!$invoice) {
                $invoice = Invoice::where('tenant_id', $item->tenant_id)
                    ->where('amount', $item->amount)
                    ->latest()
                    ->first();
            }

            return [
                'id'                  => $item->id,
                'tenant_id'           => $item->tenant_id,
                'tenant_name'         => $item->tenant_name ?: 'Tenant #' . $item->tenant_id,
                'tenant_email'        => $item->tenant_email ?: 'N/A',
                'recipient_email'     => $item->recipient_email ?? $item->tenant_email ?? 'N/A',
                'email_sent'          => (bool) ($item->email_sent ?? false),
                'phone_number_id'     => $item->phone_number_id,
                'display_name'        => $item->display_name,
                'profile_picture_url' => $item->profile_picture_url,
                'amount'              => (float) $item->amount,
                'currency'            => $item->currency ?: 'INR',
                'payment_id'          => $item->payment_id,
                'payment_status'      => $item->payment_status ?: 'free',
                'meta_status'         => $item->meta_status ?: 'applied',
                'is_free'             => ((float) $item->amount) <= 0,
                'created_at'          => $item->created_at,
                'invoice_id'          => $invoice?->id ?: ($item->invoice_id ?? null),
                'invoice_number'      => $invoice?->invoice_number ?: ($item->invoice_number ?? ('INV-PROF-' . $item->id)),
                'receipt_download_url'=> url("/api/admin/profile-changes/{$item->id}/receipt"),
            ];
        });

        return response()->json([
            'stats'        => $stats,
            'data'         => $items,
            'current_page' => $paginated->currentPage(),
            'last_page'    => $paginated->lastPage(),
            'total'        => $paginated->total(),
            'per_page'     => $paginated->perPage(),
        ]);
    }

    /**
     * GET /api/admin/profile-changes/{id}/receipt
     */
    public function downloadReceipt(Request $request, $id)
    {
        $access = $this->resolveReceiptAccess($request);
        if (!$access) {
            return response()->json(['message' => 'Unauthorized. Please provide a valid access token.'], 401);
        }

        $query = DB::table('profile_update_orders')->where('id', $id);

        if (empty($access['is_admin'])) {
            if (empty($access['tenant_id'])) {
                return response()->json(['message' => 'Unauthorized.'], 401);
            }
            $query->where('tenant_id', $access['tenant_id']);
        }

        $order = $query->first();
        if (!$order) {
            return response()->json(['message' => 'Profile update order not found.'], 404);
        }

        $invoice = null;
        if (!empty($order->invoice_id)) {
            $invoice = Invoice::find($order->invoice_id);
        }
        if (!$invoice && !empty($order->payment_id)) {
            $invoice = Invoice::where('payment_id', $order->payment_id)->first();
        }
        if (!$invoice) {
            $subscription = \App\Models\Subscription::where('tenant_id', $order->tenant_id)->latest()->first();
            $invoiceNumber = $order->invoice_number ?: ('INV-PROF-' . date('Ymd') . '-' . ($order->id ?: rand(1000, 9999)));
            $invoice = Invoice::create([
                'tenant_id'       => $order->tenant_id,
                'subscription_id' => $subscription?->id,
                'amount'          => $order->amount,
                'currency'        => $order->currency ?: 'INR',
                'status'          => 'paid',
                'payment_id'      => $order->payment_id ?: 'FREE',
                'invoice_number'  => $invoiceNumber,
                'paid_at'         => $order->created_at ? Carbon::parse($order->created_at) : now(),
            ]);

            DB::table('profile_update_orders')->where('id', $id)->update([
                'invoice_id'     => $invoice->id,
                'invoice_number' => $invoiceNumber,
            ]);
        }

        $pdfService = new ReceiptPdfService();
        $pdf = $pdfService->generate($invoice);

        $filename = 'Receipt-ProfileUpdate-' . ($invoice->invoice_number ?: $order->id) . '.pdf';

        return response($pdf, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $filename . '"',
        ]);
    }

    /**
     * POST /api/admin/profile-changes/{id}/resend-receipt
     * Resend official PDF payment receipt to the tenant/user email.
     */
    public function resendReceipt(Request $request, $id): JsonResponse
    {
        $order = DB::table('profile_update_orders')->where('id', $id)->first();
        if (!$order) {
            return response()->json(['message' => 'Profile update order not found.'], 404);
        }

        $tenant = Tenant::find($order->tenant_id);
        $user = User::where('tenant_id', $order->tenant_id)->first();
        $recipientEmail = $request->input('email') ?: ($order->recipient_email ?: ($user?->email ?: ($tenant?->email ?: null)));

        if (empty($recipientEmail)) {
            return response()->json(['message' => 'No valid recipient email address found for this tenant.'], 422);
        }

        $invoice = null;
        if (!empty($order->invoice_id)) {
            $invoice = Invoice::find($order->invoice_id);
        }
        if (!$invoice && !empty($order->payment_id)) {
            $invoice = Invoice::where('payment_id', $order->payment_id)->first();
        }
        if (!$invoice) {
            $subscription = \App\Models\Subscription::where('tenant_id', $order->tenant_id)->latest()->first();
            $invoiceNumber = $order->invoice_number ?: ('INV-PROF-' . date('Ymd') . '-' . rand(1000, 9999));
            $invoice = Invoice::create([
                'tenant_id'       => $order->tenant_id,
                'subscription_id' => $subscription?->id,
                'amount'          => $order->amount,
                'currency'        => $order->currency ?: 'INR',
                'status'          => 'paid',
                'payment_id'      => $order->payment_id ?: 'FREE',
                'invoice_number'  => $invoiceNumber,
                'paid_at'         => $order->created_at ? Carbon::parse($order->created_at) : now(),
            ]);
        }

        $pdfService = new ReceiptPdfService();
        $pdfData = $pdfService->generate($invoice);

        $invoiceNumber = $invoice->invoice_number ?: ('INV-PROF-' . $order->id);
        $amountStr = number_format((float) $order->amount, 2);

        // Send email with PDF attached
        try {
            Mail::raw(
                "Dear " . ($tenant?->business_name ?: 'Customer') . ",\n\nPlease find attached your official payment receipt for your WhatsApp Business Profile Update.\n\nInvoice Number: {$invoiceNumber}\nPayment ID: " . ($order->payment_id ?: 'N/A') . "\nAmount: Rs. {$amountStr}\nDate: " . now()->format('d M Y, h:i A') . "\n\nPropagation & Review Details:\n• Profile Picture: Reflects across WhatsApp within 5 to 15 minutes.\n• Display Name: Under official Meta automated & compliance review (takes 2 to 24 hours).\n\nIf you have any questions, feel free to contact us.\n\nWarm regards,\nV ONE DIGITALS Platform Team\nhttps://vonecrm.vonedigitals.com",
                function ($message) use ($recipientEmail, $invoiceNumber, $pdfData) {
                    $message->to($recipientEmail)
                            ->subject("Payment Receipt: WhatsApp Profile Update ({$invoiceNumber})");
                    if (!empty($pdfData)) {
                        $message->attachData($pdfData, "Receipt-{$invoiceNumber}.pdf", [
                            'mime' => 'application/pdf',
                        ]);
                    }
                }
            );

            if (Schema::hasColumn('profile_update_orders', 'email_sent')) {
                DB::table('profile_update_orders')->where('id', $id)->update([
                    'recipient_email' => $recipientEmail,
                    'email_sent'      => 1,
                    'invoice_id'      => $invoice->id,
                    'invoice_number'  => $invoiceNumber,
                    'updated_at'      => now(),
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => "Receipt PDF successfully sent to {$recipientEmail}",
            ]);
        } catch (\Throwable $e) {
            Log::error("Failed to send receipt email: " . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => "Failed to send email: " . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Resolve the caller's receipt access from a bearer/query token or session.
     *
     * @return array{is_admin: bool, tenant_id: int|null}|null
     */
    private function resolveReceiptAccess(Request $request): ?array
    {
        if (auth('admin')->check()) {
            return ['is_admin' => true, 'tenant_id' => null];
        }

        $user = null;
        if (auth('sanctum')->check()) {
            $user = auth('sanctum')->user();
        } elseif (auth('web')->check()) {
            $user = auth('web')->user();
        }

        if ($user) {
            if ($user instanceof \App\Models\Admin) {
                return ['is_admin' => true, 'tenant_id' => null];
            }

            return ['is_admin' => false, 'tenant_id' => $user->tenant_id ?? null];
        }

        $token = $request->bearerToken() ?: $request->query('token');
        if (empty($token)) {
            return null;
        }

        $accessToken = \Laravel\Sanctum\PersonalAccessToken::findToken($token);
        if (!$accessToken || ($accessToken->expires_at && $accessToken->expires_at->isPast())) {
            return null;
        }

        $tokenable = $accessToken->tokenable;

        if ($tokenable instanceof \App\Models\Admin) {
            return ['is_admin' => true, 'tenant_id' => null];
        }

        if ($tokenable instanceof User) {
            return ['is_admin' => false, 'tenant_id' => $tokenable->tenant_id];
        }

        return null;
    }
}
