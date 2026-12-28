<x-mail::message>
# Payment Received & Verified! 🎉

Dear **{{ $customerName }}**,

Thank you for your payment. Your subscription to **{{ $planName }}** has been processed successfully and your WhatsApp CRM workspace features are active.

---

### 💳 **Payment Receipt Details**
- **Receipt / Invoice #:** `{{ $invoiceNumber }}`
- **Payment ID:** `{{ $paymentId }}`
- **Plan:** {{ $planName }}
- **Amount Paid:** **{{ $amountFormatted }}**
- **Payment Status:** **CAPTURED / SUCCESS** ✅
- **Date & Time:** {{ $dateFormatted }}

<x-mail::button :url="config('app.url') . '/login'">
Go to Workspace Dashboard
</x-mail::button>

📎 **Attached Receipt:**  
We have attached the official PDF payment receipt (`{{ $invoiceNumber }}.pdf`) to this email for your accounting records.

If you have any questions or need support, reply directly to this email or reach us at **pmahi7801@gmail.com**.

Thanks for partnering with us,<br>
**{{ config('mail.from.name', 'V ONE DIGITALS') }}**  
[https://vonecrm.vonedigitals.com](https://vonecrm.vonedigitals.com)
</x-mail::message>
