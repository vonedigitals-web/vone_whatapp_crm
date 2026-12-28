<?php

namespace App\Mail;

use App\Models\Invoice;
use App\Services\Billing\ReceiptPdfService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PaymentReceiptEmail extends Mailable
{
    use Queueable, SerializesModels;

    public Invoice $invoice;
    public string $customerName;
    public string $planName;
    public string $invoiceNumber;
    public string $paymentId;
    public string $amountFormatted;
    public string $dateFormatted;

    /**
     * Create a new message instance.
     */
    public function __construct(Invoice $invoice)
    {
        $this->invoice = $invoice;
        $this->invoice->loadMissing(['tenant', 'subscription.plan']);

        $tenant = $this->invoice->tenant;
        $plan = $this->invoice->subscription?->plan;

        $this->customerName = $tenant?->name ?: ($tenant?->business_name ?: 'Valued Customer');
        $this->planName = $plan?->name ?: 'WhatsApp CRM Subscription';
        $this->invoiceNumber = $this->invoice->invoice_number ?: ('INV-' . str_pad($this->invoice->id, 6, '0', STR_PAD_LEFT));
        $this->paymentId = $this->invoice->razorpay_payment_id ?: ($this->invoice->payment_id ?: 'Razorpay Direct');

        $currency = ($this->invoice->currency === 'INR' || empty($this->invoice->currency)) ? 'Rs. ' : ($this->invoice->currency . ' ');
        $this->amountFormatted = $currency . number_format((float) $this->invoice->amount, 2);
        $this->dateFormatted = ($this->invoice->paid_at ?? $this->invoice->created_at)->format('d M Y, h:i A');
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Payment Receipt: ' . $this->invoiceNumber . ' - ' . $this->planName . ' (V ONE DIGITALS)',
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            markdown: 'emails.payment_receipt',
            with: [
                'customerName'   => $this->customerName,
                'planName'       => $this->planName,
                'invoiceNumber'  => $this->invoiceNumber,
                'paymentId'      => $this->paymentId,
                'amountFormatted'=> $this->amountFormatted,
                'dateFormatted'  => $this->dateFormatted,
            ]
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        try {
            $pdfService = new ReceiptPdfService();
            $pdfContent = $pdfService->generate($this->invoice);

            return [
                Attachment::fromData(fn () => $pdfContent, 'Receipt-' . $this->invoiceNumber . '.pdf')
                    ->withMime('application/pdf'),
            ];
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Failed to attach PDF to receipt email: ' . $e->getMessage());
            return [];
        }
    }
}
