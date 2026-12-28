<?php

namespace App\Services\Billing;

use App\Models\Invoice;
use App\Services\Billing\Pdf\Fpdf;

class ReceiptPdfService
{
    /**
     * Generate binary PDF string for the given invoice.
     */
    public function generate(Invoice $invoice): string
    {
        $invoice->loadMissing(['tenant', 'subscription.plan']);

        $tenant = $invoice->tenant;
        $subscription = $invoice->subscription;
        $plan = $subscription?->plan;

        $currencySymbol = ($invoice->currency === 'INR' || empty($invoice->currency)) ? 'Rs. ' : ($invoice->currency . ' ');
        $amountFormatted = $currencySymbol . number_format((float) $invoice->amount, 2);

        $paymentId = $invoice->razorpay_payment_id ?: $invoice->payment_id ?: 'N/A';
        $invoiceNumber = $invoice->invoice_number ?: ('INV-' . str_pad($invoice->id, 6, '0', STR_PAD_LEFT));
        $dateFormatted = ($invoice->paid_at ?? $invoice->created_at)->format('d M Y, h:i A');

        $isProfileUpdate = str_starts_with((string) $invoiceNumber, 'INV-PROF');
        $planName = $isProfileUpdate
            ? 'WhatsApp Profile Picture & Name Change Fee'
            : ($plan?->name ?? 'WhatsApp CRM Subscription');
        $customerName = $tenant?->name ?? 'Customer';
        $businessName = $tenant?->business_name ?? 'Business Account';
        $customerEmail = $tenant?->email ?? 'N/A';
        $paymentStatus = strtoupper($invoice->status ?? 'PAID');
        if ($paymentStatus === 'PAID') {
            $paymentStatus = 'CAPTURED';
        }

        $pdf = new Fpdf('P', 'mm', 'A4');
        $pdf->SetMargins(15, 15, 15);
        $pdf->SetAutoPageBreak(true, 15);
        $pdf->AddPage();

        // 1. Top Header Banner (Dark Navy)
        $pdf->SetFillColor(15, 23, 42); // #0f172a
        $pdf->RoundedRect(15, 15, 180, 28, 3, 'F');

        // Look for logo file
        $logoCandidates = [
            __DIR__ . '/Pdf/white-logo.png',
            __DIR__ . '/white-logo.png',
            base_path('white-logo.png'),
            public_path('white-logo.png'),
            resource_path('white-logo.png'),
            base_path('public/white-logo.png'),
            base_path('resources/white-logo.png'),
            base_path('../WHITE LOGO....png'),
            public_path('vone-logo-white.png'),
        ];
        $logoPath = null;
        foreach ($logoCandidates as $cand) {
            if (file_exists($cand)) {
                $logoPath = $cand;
                break;
            }
        }

        $hasRenderedLogo = false;
        if ($logoPath) {
            try {
                $imgInfo = @getimagesize($logoPath);
                $imgW = $imgInfo[0] ?? 743;
                $imgH = $imgInfo[1] ?? 220;
                $targetH = 19;
                $targetW = ($imgW / $imgH) * $targetH;
                if ($targetW > 105) {
                    $targetW = 105;
                    $targetH = ($imgH / $imgW) * $targetW;
                }
                $pdf->Image($logoPath, 20, 19.5, $targetW, $targetH);
                $hasRenderedLogo = true;
            } catch (\Throwable $e) {
                $hasRenderedLogo = false;
            }
        }

        if (!$hasRenderedLogo) {
            // Fallback only if logo image cannot be loaded
            $pdf->SetXY(22, 20);
            $pdf->SetFont('Helvetica', 'B', 15);
            $pdf->SetTextColor(255, 255, 255);
            $pdf->Cell(85, 7, 'V ONE DIGITALS', 0, 0, 'L');

            $pdf->SetXY(22, 28);
            $pdf->SetFont('Helvetica', '', 8.5);
            $pdf->SetTextColor(148, 163, 184);
            $pdf->Cell(95, 6, 'Official WhatsApp Business Cloud CRM Platform', 0, 0, 'L');
        }

        // Status Badge on Top Right
        $pdf->SetXY(135, 24);
        if ($paymentStatus === 'CAPTURED' || $paymentStatus === 'PAID') {
            $pdf->SetFillColor(16, 185, 129); // Emerald Green
            $pdf->SetTextColor(255, 255, 255);
            $pdf->SetFont('Helvetica', 'B', 10);
            $pdf->RoundedRect(138, 23.5, 50, 9, 2, 'F');
            $pdf->SetXY(138, 23.5);
            $pdf->Cell(50, 9, 'STATUS: ' . $paymentStatus, 0, 0, 'C');
        } else {
            $pdf->SetFillColor(239, 68, 68); // Red
            $pdf->SetTextColor(255, 255, 255);
            $pdf->SetFont('Helvetica', 'B', 10);
            $pdf->RoundedRect(138, 23.5, 50, 9, 2, 'F');
            $pdf->SetXY(138, 23.5);
            $pdf->Cell(50, 9, 'STATUS: ' . $paymentStatus, 0, 0, 'C');
        }

        // 2. Receipt Title & Overview
        $pdf->SetY(49);
        $pdf->SetFont('Helvetica', 'B', 14);
        $pdf->SetTextColor(15, 23, 42);
        $pdf->Cell(100, 7, 'PAYMENT RECEIPT', 0, 0, 'L');

        $pdf->SetFont('Helvetica', '', 10);
        $pdf->SetTextColor(100, 116, 139);
        $pdf->Cell(80, 7, 'Receipt #: ' . $invoiceNumber, 0, 1, 'R');

        // Decorative separator line
        $pdf->SetDrawColor(226, 232, 240); // Slate 200
        $pdf->SetLineWidth(0.4);
        $pdf->Line(15, 58, 195, 58);

        // 3. Information Columns (Billed To vs Payment Information)
        $pdf->SetY(62);
        
        // Left Column: Customer details
        $pdf->SetX(15);
        $pdf->SetFillColor(248, 250, 252);
        $pdf->RoundedRect(15, 62, 86, 42, 2, 'F');
        $pdf->RoundedRect(15, 62, 86, 42, 2, 'D');

        $pdf->SetXY(19, 65);
        $pdf->SetFont('Helvetica', 'B', 10);
        $pdf->SetTextColor(71, 85, 105);
        $pdf->Cell(78, 5, 'BILLED TO:', 0, 1, 'L');

        $pdf->SetX(19);
        $pdf->SetFont('Helvetica', 'B', 11);
        $pdf->SetTextColor(15, 23, 42);
        $pdf->Cell(78, 6, $businessName, 0, 1, 'L');

        $pdf->SetX(19);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(78, 5, 'Contact: ' . $customerName, 0, 1, 'L');

        $pdf->SetX(19);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(78, 5, 'Email: ' . $customerEmail, 0, 1, 'L');

        if (!empty($tenant?->slug)) {
            $pdf->SetX(19);
            $pdf->SetFont('Helvetica', '', 8);
            $pdf->SetTextColor(100, 116, 139);
            $pdf->Cell(78, 5, 'Workspace ID: ' . $tenant->slug, 0, 1, 'L');
        }

        // Right Column: Payment & Transaction Details
        $pdf->SetFillColor(248, 250, 252);
        $pdf->RoundedRect(109, 62, 86, 42, 2, 'F');
        $pdf->RoundedRect(109, 62, 86, 42, 2, 'D');

        $pdf->SetXY(113, 65);
        $pdf->SetFont('Helvetica', 'B', 10);
        $pdf->SetTextColor(71, 85, 105);
        $pdf->Cell(78, 5, 'PAYMENT DETAILS:', 0, 1, 'L');

        $pdf->SetX(113);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(35, 5, 'Payment Gateway:', 0, 0, 'L');
        $pdf->SetFont('Helvetica', 'B', 9);
        $pdf->Cell(43, 5, 'Razorpay Online', 0, 1, 'R');

        $pdf->SetX(113);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(35, 5, 'Payment ID:', 0, 0, 'L');
        $pdf->SetFont('Helvetica', 'B', 8);
        $pdf->Cell(43, 5, substr($paymentId, 0, 22), 0, 1, 'R');

        $pdf->SetX(113);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(35, 5, 'Date & Time:', 0, 0, 'L');
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->Cell(43, 5, $dateFormatted, 0, 1, 'R');

        $pdf->SetX(113);
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(51, 65, 85);
        $pdf->Cell(35, 5, 'Invoice Currency:', 0, 0, 'L');
        $pdf->SetFont('Helvetica', 'B', 9);
        $pdf->Cell(43, 5, $invoice->currency ?? 'INR', 0, 1, 'R');

        // 4. Line Items Table
        $pdf->SetY(112);
        
        // Table Header
        $pdf->SetFillColor(241, 245, 249); // Slate 100
        $pdf->SetDrawColor(203, 213, 225); // Slate 300
        $pdf->SetTextColor(30, 41, 59);
        $pdf->SetFont('Helvetica', 'B', 9);
        
        $pdf->Cell(105, 9, 'DESCRIPTION / PLAN', 1, 0, 'L', true);
        $pdf->Cell(35, 9, 'BILLING CYCLE', 1, 0, 'C', true);
        $pdf->Cell(40, 9, 'AMOUNT', 1, 1, 'R', true);

        // Table Row
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(15, 23, 42);
        $pdf->SetFillColor(255, 255, 255);

        if ($isProfileUpdate) {
            $pdf->Cell(105, 12, ' WhatsApp Profile Picture & Verified Name Update', 1, 0, 'L', true);
            $pdf->Cell(35, 12, 'One-Time / On-Demand', 1, 0, 'C', true);
        } else {
            $pdf->Cell(105, 12, ' ' . $planName . ' Plan Subscription', 1, 0, 'L', true);
            $pdf->Cell(35, 12, 'Monthly / Recurring', 1, 0, 'C', true);
        }
        $pdf->SetFont('Helvetica', 'B', 9);
        $pdf->Cell(40, 12, $amountFormatted . ' ', 1, 1, 'R', true);

        // Subtotal and Total Section
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->SetTextColor(71, 85, 105);
        $pdf->Cell(140, 8, 'Subtotal: ', 0, 0, 'R');
        $pdf->SetFont('Helvetica', '', 9);
        $pdf->Cell(40, 8, $amountFormatted . ' ', 0, 1, 'R');

        $pdf->Cell(140, 7, 'Taxes & GST (Included): ', 0, 0, 'R');
        $pdf->Cell(40, 7, $currencySymbol . '0.00 ', 0, 1, 'R');

        // Grand Total Row Highlight
        $pdf->SetFillColor(241, 245, 249);
        $pdf->SetDrawColor(203, 213, 225);
        $pdf->SetFont('Helvetica', 'B', 11);
        $pdf->SetTextColor(15, 23, 42);
        $pdf->Cell(140, 10, 'TOTAL PAID AMOUNT: ', 1, 0, 'R', true);
        $pdf->SetTextColor(16, 185, 129); // Green
        $pdf->Cell(40, 10, $amountFormatted . ' ', 1, 1, 'R', true);

        // 5. Payment Confirmation Banner
        $pdf->Ln(6);
        $pdf->SetFillColor(236, 253, 245); // Emerald 50
        $pdf->SetDrawColor(167, 243, 208); // Emerald 200
        $pdf->RoundedRect(15, $pdf->GetY(), 180, 18, 2, 'FD');

        $pdf->SetX(20);
        $pdf->SetFont('Helvetica', 'B', 10);
        $pdf->SetTextColor(6, 95, 70); // Emerald 800
        if ($isProfileUpdate) {
            $pdf->Cell(170, 7, 'SUCCESS: WhatsApp Profile Update Fee Received in Full', 0, 1, 'L');
            $pdf->SetX(20);
            $pdf->SetFont('Helvetica', '', 8.5);
            $pdf->SetTextColor(4, 120, 87);
            $pdf->Cell(170, 5, 'Meta Resumable Upload processed. Picture syncs in 5-15m; Name review takes 2-24h.', 0, 1, 'L');
        } else {
            $pdf->Cell(170, 7, 'SUCCESS: Payment Verified and Received in Full', 0, 1, 'L');
            $pdf->SetX(20);
            $pdf->SetFont('Helvetica', '', 8.5);
            $pdf->SetTextColor(4, 120, 87);
            $pdf->Cell(170, 5, 'Your subscription features, AI bots, WhatsApp templates, and agent seats are active.', 0, 1, 'L');
        }

        // 6. Terms & Support Box
        $pdf->Ln(8);
        $pdf->SetFont('Helvetica', 'B', 9);
        $pdf->SetTextColor(71, 85, 105);
        $pdf->Cell(180, 5, 'CUSTOMER SUPPORT & BILLING INQUIRIES', 0, 1, 'L');

        $pdf->SetFont('Helvetica', '', 8);
        $pdf->SetTextColor(100, 116, 139);
        $pdf->MultiCell(180, 4.5, "If you have any questions concerning this invoice or your subscription services, please contact our support desk at pmahi7801@gmail.com.\nTo manage your workspace, broadcast campaigns, and AI agents, visit: https://vonecrm.vonedigitals.com", 0, 'L');

        // 7. Footer Note
        $pdf->SetY(265);
        $pdf->SetDrawColor(226, 232, 240);
        $pdf->Line(15, 265, 195, 265);

        $pdf->SetY(268);
        $pdf->SetFont('Helvetica', 'I', 8);
        $pdf->SetTextColor(148, 163, 184);
        $pdf->Cell(180, 5, 'This is a computer-generated digital payment receipt. No physical signature is required.', 0, 1, 'C');
        $pdf->Cell(180, 4, 'V ONE DIGITALS CRM - All Rights Reserved', 0, 1, 'C');

        return $pdf->Output('S');
    }
}
