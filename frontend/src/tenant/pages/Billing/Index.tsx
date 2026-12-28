import { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { DataTable } from '@/shared/components/ui/DataTable';
import { formatCurrency, formatDate, formatNumber } from '@/shared/utils/formatters';
import type { BillingStatus } from '@/tenant/types';

interface Invoice {
  id: number;
  amount: number;
  status: string;
  paid_at: string | null;
  description: string;
}

interface Plan {
  id: number;
  name: string;
  slug: string;
  description?: string;
  badge?: string;
  cta_text?: string;
  price: number;
  price_monthly: number;
  message_quota: number;
  max_agents?: number;
  max_waba?: number;
  max_contacts?: number;
  features: string[];
}

const FEATURE_NAME_MAP: Record<string, string> = {
  broadcast: 'Broadcast Campaigns & Bulk Messaging',
  templates: 'Official Meta Template Approval & Sync',
  flows: 'Visual Drag & Drop Flow Builder',
  ai_agent: '⚡ Smart AI Auto-Responder (24/7)',
  catalog: 'WhatsApp Product Catalog & Cart',
  analytics: 'Advanced Analytics & Delivery Reports',
  team: 'Multi-Agent Shared Inbox & Routing',
  api: 'Dedicated Webhooks & REST API Access',
};

export default function Billing() {
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);

  const loadRazorpay = () => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    Promise.all([
      tenantWebApi.get<BillingStatus>('/billing/summary').then((r) => setBilling(r.data)).catch(() => setBilling(null)),
      tenantWebApi.get<Plan[]>('/billing/plans').then((r) => setPlans(Array.isArray(r.data) ? r.data : [])).catch(() => setPlans([])),
      tenantWebApi.get<any>('/billing/invoices').then((r) => {
        const data = r.data?.data ?? [];
        setInvoices(Array.isArray(data) ? data : []);
      }).catch(() => setInvoices([])),
    ]).finally(() => setLoading(false));
  }, []);

  const handleUpgrade = async (slug: string) => {
    setUpgrading(slug);
    try {
      const res = await tenantWebApi.get<any>(`/billing/checkout/${slug}`);

      const data = res.data?.data || res.data;

      if (data.provider === 'razorpay') {
         const isLoaded = await loadRazorpay();
         if (!isLoaded) {
           alert('Razorpay SDK failed to load. Are you offline?');
           return;
         }

         const options = {
           key: data.key,
           amount: data.amount,
           currency: data.currency,
           name: 'WhatsApp CRM',
           description: `Upgrade to ${slug.toUpperCase()} plan`,
           order_id: data.order_id,
           handler: async function (response: any) {
              try {
                await tenantWebApi.post('/billing/verify', {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  plan_slug: slug,
                });
                alert('Payment successful and plan updated!');
                window.location.reload();
              } catch (err) {
                alert('Payment verification failed.');
              }
           },
            theme: {
              color: '#dc2626'
            }
          };

          const rzp = new (window as any).Razorpay(options);
          rzp.on('payment.failed', function (response: any){
            alert(response.error.description);
          });
          rzp.open();
      } else if (data.checkout_url) {
        window.location.href = data.checkout_url;
      }
    } catch {
      alert('Failed to initiate checkout. Please ensure API keys are configured.');
    } finally {
      setUpgrading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-100">Billing & Plans</h1>

      {/* Current Plan & Official Meta Limits */}
      {billing && (
        <Card title="Current Subscription & Meta Messaging Capacity">
          <div className="space-y-5">
            {billing.is_expired && (
              <div className="rounded-xl border border-red-700/80 bg-red-950/70 p-3.5 text-xs text-red-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">🔒</span>
                  <span><strong>Subscription Expired:</strong> Your platform validity period has ended. Select a plan below to renew.</span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <div className="text-xl font-extrabold text-slate-100">
                    {billing.is_paid && billing.plan?.name ? billing.plan.name : 'No Active Plan (Unpaid)'}
                  </div>
                  <Badge color={billing.is_paid && billing.status === 'active' ? 'green' : 'amber'}>
                    {billing.is_paid && billing.status === 'active' ? 'Active' : (billing.is_expired ? 'Expired' : 'Payment Required')}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Platform Validity: <strong className="text-slate-200">{billing.validity_label || (billing.current_period_end ? `Renews on ${formatDate(billing.current_period_end)}` : 'No Expiry')}</strong>
                  {' • '}
                  <span className="text-emerald-400 font-semibold">
                    {billing.crm_unlimited || billing.plan_message_quota === -1
                      ? 'CRM Messages: Unlimited'
                      : `Monthly CRM Quota: ${formatNumber(billing.plan_message_quota as number)} msgs/mo`}
                  </span>
                </p>
              </div>

              {billing.current_period_end && (
                <div className="text-xs text-slate-400 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 shrink-0">
                  Period End: <strong className="text-slate-200">{formatDate(billing.current_period_end)}</strong>
                  {typeof billing.days_left === 'number' && (
                    <span className="text-slate-400"> ({billing.days_left > 0 ? `${billing.days_left} days left` : 'Expires today'})</span>
                  )}
                </div>
              )}
            </div>

            {/* Monthly CRM Plan Quota Section (if limited) */}
            {billing.is_paid && !billing.crm_unlimited && typeof billing.plan_message_quota === 'number' && billing.plan_message_quota > 0 && (
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <span>💬</span> CRM Monthly Message Limit ({billing.plan?.name || 'Plan'})
                  </span>
                  <span className="font-mono text-slate-300">
                    <strong className="text-white">{formatNumber(billing.plan_messages_used || billing.messages_this_month || 0)}</strong> / {formatNumber(billing.plan_message_quota)} used
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      (billing.plan_usage_percent ?? 0) > 90 ? 'bg-red-500' : (billing.plan_usage_percent ?? 0) > 75 ? 'bg-amber-500' : 'bg-red-600'
                    }`}
                    style={{ width: `${Math.min(billing.plan_usage_percent ?? 0, 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Resets on the 1st of every month</span>
                  <span>{billing.plan_messages_remaining === 'Unlimited' ? 'Unlimited remaining' : `${formatNumber(billing.plan_messages_remaining as number || 0)} messages remaining`}</span>
                </div>
              </div>
            )}

            {/* Official Meta Messaging Limit */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <span>🏛️</span> Official Meta WhatsApp Messaging Limit
                  </span>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {billing.meta_connected
                      ? (billing.meta_tier_label || `${billing.message_quota} Unique Customers / 24 Hours`)
                      : 'Connect Meta to activate official 24h messaging limit'}
                  </div>
                </div>
                {billing.meta_connected && (
                  <Badge color="green" className="w-fit">
                    Meta Tier: {billing.meta_tier || 'TIER_1K'}
                  </Badge>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Rolling 24-hr contacts messaged: <strong className="text-slate-200">{formatNumber(billing.messages_used)}</strong> / {typeof billing.message_quota === 'number' ? formatNumber(billing.message_quota) : billing.message_quota}</span>
                  <span className="font-semibold text-slate-200">{billing.usage_percent}% 24h capacity used</span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      billing.usage_percent > 90 ? 'bg-red-500' : billing.usage_percent > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(billing.usage_percent, 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Governed by Meta's official 24-hour rolling contact limits. Meta automatically upgrades your tier (250 → 1K → 10K → 100K) as you maintain high quality.
                </p>
              </div>

              {/* Meta Payment Card explanation banner if not added */}
              {billing.meta_connected && !billing.meta_payment_card_added && (
                <div className="rounded-lg bg-amber-950/40 border border-amber-800/50 p-3 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <span className="text-base shrink-0">💳</span>
                    <div>
                      <strong>Why is my Meta limit 250? (Unverified Starter)</strong>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Meta caps newly registered phone numbers at <strong>250 contacts / 24 hours</strong> until you add a payment card in Meta Business Manager and complete Business Verification. Meta upgrades to 1,000+ contacts/day after 7 days of high quality messaging.
                      </p>
                    </div>
                  </div>
                  <a
                    href="https://business.facebook.com/billing_hub"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shrink-0 self-start sm:self-auto"
                  >
                    Add Card on Meta ↗
                  </a>
                </div>
              )}

              {/* How to increase limit helper banner */}
              <div className="rounded-lg bg-sky-950/40 border border-sky-800/40 p-3 text-xs text-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <strong>How to Increase Meta Messaging Limit?</strong>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    1. Add a credit/debit card on Meta Billing. 2. Verify your business in Meta Business Manager. 3. Maintain Green quality rating. Meta will automatically scale your tier from 250 → 1,000 → 10,000 → 100,000.
                  </p>
                </div>
                <a
                  href="https://business.facebook.com/latest/whatsapp_manager/phone_numbers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white shrink-0"
                >
                  Meta Manager ↗
                </a>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
                <div className="text-lg font-bold text-slate-100">{billing.max_agents}</div>
                <div className="text-xs text-slate-400">Max Agents</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
                <div className="text-lg font-bold text-slate-100">{billing.max_waba}</div>
                <div className="text-xs text-slate-400">WABAs</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
                <div className="text-lg font-bold text-slate-100">{formatNumber(billing.max_contacts)}</div>
                <div className="text-xs text-slate-400">Contacts</div>
              </div>
            </div>

            {/* Meta spend */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="text-sm font-medium text-slate-300 min-w-0">
                  {billing.meta_connected ? 'Meta / WhatsApp Cloud Spend' : 'Meta Spend (Connect Meta to monitor)'}
                </div>
                <Badge color={billing.meta_connected ? 'green' : 'red'} className="w-fit">
                  {billing.meta_connected ? 'Connected' : 'Not connected'}
                </Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-100">
                  {formatCurrency(billing.month_spend ?? 0)}
                </span>
                <span className="text-sm text-slate-400">spent this month on Meta messaging fees</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {billing.messages_this_month ?? billing.messages_used} messages sent this month
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Upgrade Plans */}
      {plans.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-semibold text-slate-100">Select / Upgrade Plan</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {plans.map((plan) => {
              const isPaidActive = Boolean(
                billing?.is_paid ||
                (billing?.status === 'active' && billing?.plan && billing?.payment_provider !== 'manual')
              );
              const isCurrent = isPaidActive && (billing?.plan?.id === plan.id || billing?.plan?.slug === plan.slug);

              return (
                <div
                  key={plan.slug}
                  className={`relative rounded-xl border-2 p-6 transition-shadow ${
                    isCurrent
                      ? 'border-red-600 bg-red-950/20 shadow-md'
                      : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge color="red">Current Plan</Badge>
                    </div>
                  )}
                  <div className="mb-4 text-center">
                    <div className="text-lg font-bold text-slate-100">{plan.name}</div>
                    <div className="mt-1 text-3xl font-extrabold text-slate-100">
                      {formatCurrency(plan.price_monthly ?? plan.price)}
                    </div>
                    <div className="text-sm text-slate-400">/month</div>
                  </div>
                  <div className="mb-4 flex flex-wrap gap-1 justify-center">
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 border border-slate-800">
                      {plan.message_quota && plan.message_quota > 0 ? `${Number(plan.message_quota).toLocaleString('en-IN')} Msgs` : 'Unlimited Msgs'}
                    </span>
                    <span className="rounded bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 border border-slate-800">
                      {plan.max_agents && plan.max_agents > 0 ? `${plan.max_agents} Agents` : 'Unlimited Agents'}
                    </span>
                  </div>

                  <ul className="mb-6 space-y-2">
                    {(plan.features?.length ? plan.features : []).map((f) => {
                      const displayLabel = FEATURE_NAME_MAP[f.trim().toLowerCase()] || f;
                      const isAi = displayLabel.includes('⚡') || displayLabel.includes('AI');
                      return (
                        <li key={f} className="flex items-start gap-2 text-xs text-slate-300">
                          <span className="text-red-500 font-bold shrink-0">✓</span>
                          <span className={isAi ? 'font-semibold text-white' : ''}>{displayLabel}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="text-center">
                    {isCurrent ? (
                      <Button variant="secondary" disabled className="w-full">Current Active Plan</Button>
                    ) : (
                      <Button
                        onClick={() => handleUpgrade(plan.slug)}
                        loading={upgrading === plan.slug}
                        variant={plan.slug === 'professional' ? 'primary' : 'outline'}
                        className="w-full font-bold"
                      >
                        {isPaidActive ? `Upgrade to ${plan.name}` : `Activate ${plan.name}`}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Invoices */}
      <Card title="Invoices">
        {!invoices.length ? (
          <EmptyState title="No invoices" description="Your billing history will appear here." />
        ) : (
          <DataTable
            columns={[
              { key: 'description', label: 'Description' },
              { key: 'amount', label: 'Amount', render: (inv: Invoice) => formatCurrency(inv.amount) },
              { key: 'status', label: 'Status', render: (inv: Invoice) => <Badge color={inv.status === 'paid' ? 'green' : 'red'}>{inv.status}</Badge> },
              { key: 'paid_at', label: 'Paid At', render: (inv: Invoice) => formatDate(inv.paid_at) },
            ]}
            data={invoices}
            rowKey={(inv: Invoice) => inv.id}
          />
        )}
      </Card>
    </div>
  );
}
