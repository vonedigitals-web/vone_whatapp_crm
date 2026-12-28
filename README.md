# WhatsApp CRM — Multi-Tenant SaaS Platform

A complete multi-tenant WhatsApp Business CRM platform with a **tenant user panel** (13 modules) and a **super admin panel** (13 workflows). Built with Laravel (PHP) + React + MySQL.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Laravel 11, PHP 8.2+ |
| Frontend | React 18 (Vite), TypeScript, Tailwind CSS, Zustand, ECharts |
| Database | MySQL 8.0 |
| Queue / Cache | Redis (predis) + Laravel Horizon |
| Realtime | Laravel Reverb / Pusher (Pusher protocol) |
| Payments | Razorpay + Stripe |
| AI | OpenAI API (GPT-4o / GPT-4o-mini) |
| WhatsApp | Meta Graph API v21.0 (Embedded Signup, Cloud API) |

## Project Layout

```
whatapp_crm/
├── app/
│   ├── Http/Controllers/     # Admin, Tenant, Webhook, Api controllers
│   ├── Jobs/                 # WhatsApp, Campaign, AI, Admin queue jobs
│   ├── Middleware/           # Auth + role middleware (Admin/Tenant)
│   ├── Models/               # 31 Eloquent models (multi-tenant scoped)
│   ├── Observers/            # MessageObserver (analytics, alerts)
│   ├── Scopes/               # TenantScope (automatic tenant isolation)
│   ├── Services/             # WhatsApp, AI, Inbox, Campaign, Billing, Admin
│   └── Events/Listeners/     # Message events → realtime broadcast/analytics
├── database/
│   ├── migrations/           # 32 tables (schema contract)
│   └── seeders/              # Plans, admin user, feature flags
├── routes/
│   ├── admin.php             # Super admin panel routes
│   ├── tenant.php            # Tenant user panel routes
│   ├── webhooks.php          # Meta + payment webhooks
│   ├── api.php               # Sanctum API (admin + tenant)
│   └── channels.php          # Reverb/pusher broadcast channels
├── config/                   # whatsapp.php, ai.php, platform.php, services.php
└── frontend/                 # React SPA (admin.html + tenant.html entrypoints)
    ├── src/admin/            # Super admin panel (17 pages)
    ├── src/tenant/           # Tenant panel (19 pages)
    └── src/shared/           # Types, utils, UI kit, API clients
```

## Features

### Tenant Panel (13 modules)
1. **Meta Setup** — Embedded Signup (OAuth code exchange), WABA + phone number registration, webhook registration
2. **Inbox** — Real-time chat, 24h customer-service window, agent assignment, manual/human chat modes, typing indicators
3. **Contacts/CRM** — Segments, tags, custom fields, bulk import
4. **Broadcast Campaigns** — Template-based, segment targeting, scheduling, live progress/analytics
5. **Templates** — Full template editor with `{{var}}` detection, Meta review status sync
6. **No-code Flows** — Drag-drop flow builder (answers, conditions, wait, AI reply, human handoff)
7. **AI Agent** — GPT-powered auto-replies with knowledge base, confidence threshold, keyword handoff
8. **Analytics** — Message volume, delivery, AI performance, campaign stats
9. **Team** — Roles (admin/manager/agent), invites, online status
10. **Billing** — Plans, usage meter, upgrades, invoice history
11. **Integrations** — Webhooks, API access, catalog/commerce (wired for upcoming)
12. **Compliance** — Opt-in policy, data retention, WhatsApp policy guidance
13. **Settings** — Business profile, timezone, greeting, signature

### Super Admin Panel (13 workflows)
Dashboard · Tenant management (suspend/impersonate) · Billing & revenue · Plans · Live message monitor · Delivery health · System health · Audit log · Abuse detection · Admin users · Global search · Platform settings · Announcements

## Backend Endpoints

- Webhook (Meta/WABA): `POST /webhook/inbound/{slug}` (HMAC-verified, returns 200 before async job)
- Webhook (payments): Razorpay `payments/razorpay`, Stripe `payments/stripe`
- Tenant panel: `/dashboard`, `/inbox`, `/conversations`, `/contacts`, `/templates`, `/campaigns`, `/flows`, `/ai`, `/analytics`, `/team`, `/billing`, `/settings*` (web routes, session auth)
- API (Sanctum): `/api/tenant/*`, `/api/admin/*`

## Local Setup

### Prerequisites
- PHP 8.2+, Composer, MySQL 8.0, Redis, Node 18+, npm

### 1. Backend
```bash
cd C:\Users\pc\Downloads\vone_projects_developement_mahi\whatapp_crm
composer install
copy .env.example .env
# edit .env: DB_DATABASE, DB_USERNAME, DB_PASSWORD, APP_URL, QUEUE_CONNECTION=redis,
#            META_APP_ID/SECRET, OPENAI_API_KEY, RAZORPAY_*, STRIPE_*, REVERB_*
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve          # http://localhost:8000
```

### 2. Queue workers & realtime (separate terminals)
```bash
php artisan horizon        # queues: whatsapp, campaigns, ai, admin
php artisan reverb:start   # websocket server (if using Reverb)
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev                # http://localhost:5173
```

SPA entrypoints:
- **Admin panel**: `http://localhost:5173/admin.html` → login redirected to `/admin/login`
- **Tenant panel**: `http://localhost:5173/tenant.html` → login redirected to `/login`

### 4. Cron (usage tracking, abuse checks, metrics)
```bash
* * * * * cd /path/to/whatapp_crm && php artisan schedule:run >> /dev/null 2>&1
```

## Default Login (after seeding)

| Panel | Email | Password |
|-------|-------|----------|
| Super Admin | `owner@yourdomain.com` | `password` |
| Tenant (demo) | created via DB / admin panel | — |

> **Always change the seeded admin password in production.**

## Environment Notes
- Tenant scoping is enforced automatically via the `TenantScope` global scope on all tenant-owned models.
- Incoming messages refresh the 24h customer-service window; template messages reset it to 0.
- Abuse detection thresholds, impersonation TTL, and feature flags are configurable in `.env` (see `.env.example`).
- Outbound messages use approved templates only (Messaging/`TEMPLATE`); free-form text requires an open 24h window.

## Security
- HMAC SHA-256 webhook verification for all Meta callbacks
- Multi-tenant row isolation via global scopes + middleware
- Role-based access (owner/support/auditor for admin; admin/manager/agent for tenants)
- Impersonation sessions rate-limited (5/hour) and expiring (30 min), always audit-logged
- Secrets only in `.env`, never committed