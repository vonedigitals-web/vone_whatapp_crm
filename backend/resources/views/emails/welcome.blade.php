<x-mail::message>
# Welcome to WhatsApp CRM, {{ $name }}!

Your workspace has been successfully created. You can now log in and start engaging with your customers on WhatsApp!

Here are your login credentials:

**Email Address:** {{ $email }}  
**Password:** {{ $password }}  

<x-mail::button :url="config('app.url') . '/login'">
Log in to Workspace
</x-mail::button>

We highly recommend changing your password after you log in for the first time.

Thanks,<br>
{{ config('app.name') }}
</x-mail::message>
