import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { tenantWebApi } from '@/shared/utils/api';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Avatar } from '@/shared/components/ui/Avatar';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { formatNumber, formatCompact, formatCurrency, timeAgo } from '@/shared/utils/formatters';
import type { TenantDashboardData, MetaMessagingLimits } from '@/tenant/types';
import type { Conversation } from '@/shared/types';

export default function Dashboard() {
  const [data, setData] = useState<TenantDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingLimits, setSyncingLimits] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [showScalingGuide, setShowScalingGuide] = useState(false);
  const [dismissPaymentIssue, setDismissPaymentIssue] = useState(false);
  const [issueTab, setIssueTab] = useState<'free_test' | 'add_card'>('free_test');

  const fetchDashboardData = useCallback(() => {
    return tenantWebApi
      .get<TenantDashboardData>('/dashboard/summary')
      .then((res) => setData(res.data))
      .catch(() => setData(null));
  }, []);

  useEffect(() => {
    fetchDashboardData().finally(() => setLoading(false));
  }, [fetchDashboardData]);

  const handleSyncMetaLimits = async () => {
    setSyncingLimits(true);
    setSyncSuccessMsg(null);
    try {
      const res = await tenantWebApi.post('/settings/meta/sync-limits');
      await fetchDashboardData();
      setSyncSuccessMsg(res.data?.message || 'Meta limits refreshed successfully from WhatsApp Cloud API.');
      setTimeout(() => setSyncSuccessMsg(null), 6000);
    } catch {
      setSyncSuccessMsg('Failed to sync limits with Meta. Please check your token.');
      setTimeout(() => setSyncSuccessMsg(null), 6000);
    } finally {
      setSyncingLimits(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const quota = data?.quota;
  const meta = data?.meta;
  const metaLimits = data?.meta_messaging_limits;
  const sub = data?.subscription;
  const recent = (data?.recent_conversations ?? []) as Conversation[];
  const metaPaymentIssue = data?.meta_payment_issue;

  const isMetaConnected = Boolean(meta?.connected);
  const isExpired = Boolean(data?.is_expired || sub?.is_expired);
  const isPaid = Boolean(data?.is_paid && !isExpired);
  // Payment card status: show warning if no card added (Meta won't auto-upgrade tier without it)
  const metaPaymentCardAdded = Boolean(data?.meta_payment_card_added);
  const planMessageQuota = data?.plan_message_quota ?? -1; // -1 = unlimited

  const lineOption = data?.daily_messages?.length
    ? {
        tooltip: { trigger: 'axis', backgroundColor: '#0f172a', borderColor: '#1e293b', textStyle: { color: '#f8fafc' } },
        grid: { left: 40, right: 20, top: 20, bottom: 40 },
        xAxis: {
          type: 'category',
          data: data.daily_messages.map((d) => d.date),
          axisLabel: { fontSize: 11, color: '#94a3b8' },
          axisLine: { lineStyle: { color: '#334155' } },
        },
        yAxis: { 
          type: 'value', 
          splitLine: { lineStyle: { type: 'dashed', color: '#1e293b' } },
          axisLabel: { color: '#94a3b8' },
        },
        series: [
          {
            type: 'line',
            smooth: true,
            areaStyle: { opacity: 0.25, color: '#dc2626' },
            data: data.daily_messages.map((d) => d.total),
            itemStyle: { color: '#dc2626' },
          },
        ],
      }
    : null;

  return (
    <div className="space-y-4 sm:space-y-6 pb-8">
      {/* Subscription Expired Alert */}
      {isExpired && (
        <div className="rounded-xl border border-red-700/80 bg-gradient-to-r from-red-950/80 to-rose-950/60 p-4 shadow-lg animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="text-2xl mt-0.5">🔒</span>
              <div>
                <h4 className="text-sm font-bold text-red-200">Subscription Validity Period Expired</h4>
                <p className="text-xs text-red-300/90 mt-0.5">
                  Your platform subscription validity period has expired ({sub?.validity_label || 'Ended'}). Messaging and outbound campaigns are currently locked. Please renew or upgrade your plan to immediately restore full access.
                </p>
              </div>
            </div>
            <Link
              to="/billing"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-md transition-all shrink-0"
            >
              Renew Platform Plan Now →
            </Link>
          </div>
        </div>
      )}

      {/* Sync Success Feedback */}
      {syncSuccessMsg && (
        <div className="rounded-xl border border-emerald-800/80 bg-emerald-950/70 p-3 text-xs text-emerald-300 flex items-center justify-between animate-fade-in shadow-sm">
          <div className="flex items-center gap-2">
            <span>✅</span>
            <span>{syncSuccessMsg}</span>
          </div>
          <button
            onClick={() => setSyncSuccessMsg(null)}
            className="text-emerald-400 hover:text-emerald-200 font-bold px-2 py-0.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Meta WhatsApp Error 131042 / Payment Required Alert Banner */}
      {metaPaymentIssue?.has_issue && !dismissPaymentIssue && (
        <div className="rounded-2xl border-2 border-red-500/80 bg-gradient-to-br from-red-950/95 via-slate-900 to-amber-950/80 p-5 shadow-2xl animate-fade-in space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="text-3xl p-2.5 rounded-xl bg-red-900/60 border border-red-600/70 shrink-0">⚠️</span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-red-600 text-white animate-pulse">
                    Action Required
                  </span>
                  <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-slate-800 text-red-300 border border-red-800/80">
                    Meta Cloud API • Error 131042
                  </span>
                  {metaPaymentIssue.failed_at && (
                    <span className="text-[11px] text-slate-400">
                      Failed {timeAgo(metaPaymentIssue.failed_at)}
                    </span>
                  )}
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  Meta WhatsApp Messaging Restricted: Business Eligibility / Payment Method Required
                </h3>
                <p className="text-xs text-red-200/90 leading-relaxed">
                  {metaPaymentIssue.broadcast_name ? (
                    <>Your broadcast <strong className="text-white font-semibold">"{metaPaymentIssue.broadcast_name}"</strong> with template <code className="px-1.5 py-0.5 rounded bg-black/50 text-amber-300 font-mono text-[11px]">{metaPaymentIssue.template_name || 'order_status_alert'}</code> failed to deliver because Meta requires a payment method on your WhatsApp Business Account.</>
                  ) : (
                    <>Outbound template messages are blocked because your WhatsApp Business Account has no active payment method in Meta Business Manager.</>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncMetaLimits}
                disabled={syncingLimits}
                className="text-xs h-8 border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                {syncingLimits ? '🔄 Checking...' : '🔄 Re-check Meta'}
              </Button>
              <button
                onClick={() => setDismissPaymentIssue(true)}
                className="h-8 w-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all text-xs"
                title="Dismiss banner"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Explanation: Why did it work yesterday? */}
          <div className="rounded-xl border border-sky-800/60 bg-sky-950/50 p-3.5 space-y-1.5 text-xs text-sky-200">
            <div className="flex items-center gap-2 font-bold text-sky-300">
              <span className="text-base">💡</span>
              <span className="text-sm">Why did it work yesterday without payment, but fails today?</span>
            </div>
            <p className="text-[12px] leading-relaxed text-sky-200/90">
              <strong>Yesterday:</strong> When a customer sent a message to your WhatsApp number (<code className="text-amber-300 font-mono bg-black/40 px-1.5 py-0.5 rounded font-semibold">{metaPaymentIssue.phone_number || meta?.phone_number || '+91 99661 92920'}</code>), Meta opened an official <strong>free 24-hour Customer Service Window</strong>. While that window was open, you were able to test and send messages/templates for free!
            </p>
            <p className="text-[12px] leading-relaxed text-sky-200/90">
              <strong>Today:</strong> More than 24 hours passed since the customer's last message, so the free customer service window <strong>expired (closed)</strong>. Any outgoing message now counts as a <strong>Business-Initiated Conversation</strong>, which Meta blocks unless a Credit/Debit card is linked to your Meta WhatsApp Business Account.
            </p>
          </div>

          {/* Tabbed Solutions: Free 24h Window vs Add Card */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2 border-b border-slate-800/80 pb-2">
              <button
                onClick={() => setIssueTab('free_test')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  issueTab === 'free_test'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                📱 Option 1: Free Testing (Reopen 24h Window)
              </button>
              <button
                onClick={() => setIssueTab('add_card')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  issueTab === 'add_card'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                💳 Option 2: Add Card on Meta (Permanent Broadcast Fix)
              </button>
            </div>

            {issueTab === 'free_test' ? (
              <div className="rounded-xl bg-slate-950/80 border border-emerald-900/60 p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-bold">
                  <span>📱</span>
                  <span>How to test templates for free right now:</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 text-[12px]">
                  <li>
                    Open WhatsApp on your mobile phone and message your business number:{' '}
                    <strong className="text-white font-mono bg-black/60 px-2 py-0.5 rounded border border-slate-700">
                      {metaPaymentIssue.phone_number || meta?.phone_number || '+91 99661 92920'}
                    </strong>
                  </li>
                  <li>
                    Type and send <strong className="text-emerald-300 font-semibold">"Hi"</strong> or <strong className="text-emerald-300 font-semibold">"Hello"</strong>.
                  </li>
                  <li>
                    This immediately <strong>reopens the 24-hour Free Customer Window</strong> on Meta.
                  </li>
                  <li>
                    Go to <strong>Live Chat / Inbox</strong> or send your template again — it will deliver immediately!
                  </li>
                </ol>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to="/inbox"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all"
                  >
                    Open Live Chat / Inbox →
                  </Link>
                  <Link
                    to="/broadcast/create"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all"
                  >
                    Try Broadcast Again →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-950/80 border border-blue-900/60 p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-blue-400 font-bold">
                  <span>💳</span>
                  <span>How to enable Outbound Broadcasts to any customer:</span>
                </div>
                <p className="text-[12px] text-slate-300">
                  To broadcast templates to hundreds of contacts who have not messaged you recently, Meta requires a payment card attached to your WhatsApp Business Account (WABA):
                </p>
                <div className="rounded-lg bg-black/50 border border-slate-800 p-3 space-y-1 text-xs font-mono text-slate-300">
                  <div>WABA Name: <strong className="text-white">{metaPaymentIssue.waba_name || 'Funny_boy_vijayawada'}</strong></div>
                  <div>WABA ID: <strong className="text-amber-400">{metaPaymentIssue.waba_id || '2204633790930796'}</strong></div>
                  <div>Status: <span className="text-red-400 font-bold">Payment Card Missing on Meta</span></div>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[12px] pt-1">
                  <li>Click the button below to open Meta Business Manager Payment Settings.</li>
                  <li>Select your WhatsApp account and add a Credit or Debit card (Visa/Mastercard/RuPay with international payments enabled).</li>
                  <li>Meta immediately lifts Error 131042 so you can broadcast freely to all contacts!</li>
                </ol>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href="https://business.facebook.com/billing_hub/payment_methods"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-all"
                  >
                    Open Meta Business Manager Payment Settings ↗
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSyncMetaLimits}
                    disabled={syncingLimits}
                    className="text-xs h-8 border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    {syncingLimits ? '🔄 Syncing...' : 'I Added My Card • Sync Now 🔄'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Low Balance / Meta Alert Banner */}
      {meta?.is_balance_low && meta?.alert && (
        <div className="rounded-xl border border-amber-800/80 bg-gradient-to-r from-amber-950/60 to-orange-950/40 p-3.5 sm:p-4 shadow-sm animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <span className="text-xl sm:text-2xl mt-0.5">⚠️</span>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-amber-300">Meta WhatsApp Balance & Payment Alert</h4>
                <p className="text-xs text-amber-400/90 mt-0.5">{meta.alert}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="https://business.facebook.com/billing_hub"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-all"
              >
                Recharge on Meta ↗
              </a>
              <Link
                to="/settings/meta"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-amber-300 border border-amber-800/80 hover:bg-slate-800 transition-all"
              >
                Meta Settings
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatsCard
          label="Open Conversations"
          value={data ? formatNumber(data.open_conversations) : '—'}
          color="blue"
        />
        <StatsCard
          label="Unread Messages"
          value={data ? formatNumber(data.unread_messages) : '—'}
          color="amber"
        />
        <StatsCard
          label="New Contacts (Week)"
          value={data ? formatNumber(data.new_contacts_week) : '—'}
          color="green"
        />
        <StatsCard
          label="Messages Today"
          value={data ? formatNumber(data.messages_today) : '—'}
          color="purple"
        />
      </div>

      {/* Top Cards Grid: Meta Official Messaging Limit & Meta Cloud Status */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Card 1: Official Meta WhatsApp Messaging Limit */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 text-slate-100 p-5 shadow-md space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/70 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                  Official Meta Limit
                </span>
                {metaLimits?.tier && (
                  <span className="text-[11px] font-semibold text-slate-400">
                    {metaLimits.tier}
                  </span>
                )}
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1">
                {isMetaConnected ? (
                  metaLimits?.messaging_limit === -1 ? (
                    'Unlimited Unique Contacts / 24h'
                  ) : (
                    `${formatNumber(metaLimits?.messaging_limit ?? 250)} Contacts / 24 Hours`
                  )
                ) : (
                  'Connect Meta to View Official Limit'
                )}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isMetaConnected 
                  ? (metaLimits?.tier_label || 'Official WhatsApp Cloud API 24-Hour Messaging Tier')
                  : 'Requires active WhatsApp Business Account connection'}
              </p>
            </div>

            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncMetaLimits}
                disabled={syncingLimits}
                className="text-xs h-7 px-2.5 border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200"
                title="Fetch live messaging tier & quality from Meta Graph API"
              >
                {syncingLimits ? '🔄 Syncing...' : '🔄 Sync Meta'}
              </Button>
              {metaLimits?.quality_rating && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  metaLimits.quality_rating === 'green'
                    ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60'
                    : metaLimits.quality_rating === 'yellow'
                    ? 'bg-amber-950/80 text-amber-400 border-amber-800/60'
                    : 'bg-red-950/80 text-red-400 border-red-800/60'
                }`}>
                  Quality: {metaLimits.quality_rating.toUpperCase()}
                </span>
              )}
            </div>
          </div>

          {/* Progress Bar of 24-hr contacts sent vs Meta Tier Limit */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">
                Rolling 24-Hour Contacts: <strong className="text-white">{formatNumber(metaLimits?.used_24h ?? quota?.used ?? 0)}</strong>
                {metaLimits?.messaging_limit && metaLimits.messaging_limit > 0 && (
                  <span className="text-slate-400"> / {formatNumber(metaLimits.messaging_limit)}</span>
                )}
              </span>
              <span className="font-semibold text-slate-200">
                {metaLimits?.is_unlimited ? '0% (Unlimited)' : `${quota?.percent ?? 0}% capacity used`}
              </span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-950 border border-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  (quota?.percent ?? 0) > 90 
                    ? 'bg-red-500' 
                    : (quota?.percent ?? 0) > 70 
                    ? 'bg-amber-500' 
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(quota?.percent ?? 0, 100)}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400 pt-0.5">
              <span>Window: Rolling 24 Hours (Meta Standard)</span>
              <span>CRM Platform Messages: <strong className="text-emerald-400">Unlimited</strong></span>
            </div>
          </div>

          {/* Plan CRM Message Limit & Meta Tier Requirement */}
          <div className="rounded-xl bg-slate-950/80 border border-slate-800/80 p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Platform Subscription
              </span>
              <Badge color={isPaid ? 'green' : 'amber'}>
                {isPaid ? (sub?.plan_name || 'Active Plan') : (isExpired ? 'Expired' : 'Unpaid')}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-300">
                {sub?.validity_label || (isPaid ? 'Active Subscription' : 'Plan not activated')}
              </span>
              <Link to="/billing" className="text-xs font-bold text-red-400 hover:text-red-300">
                {isPaid ? 'Manage Billing →' : 'Activate Plan →'}
              </Link>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-1">
              <span className="text-slate-400">CRM Messages:</span>
              <span className="text-emerald-400 font-bold">
                {isPaid
                  ? (planMessageQuota === -1 ? 'Unlimited' : `${planMessageQuota.toLocaleString()} / plan`)
                  : 'Limited (Upgrade Plan)'}
              </span>
            </div>
          </div>

          {/* Meta Payment Card Alert — shown only when connected but no card added */}
          {isMetaConnected && !metaPaymentCardAdded && (
            <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-3 space-y-1.5">
              <div className="flex items-start gap-2">
                <span className="text-base shrink-0">💳</span>
                <div>
                  <p className="text-[11px] font-bold text-amber-300">Why is my Meta limit still 250?</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Meta keeps new accounts at <strong className="text-white">250 contacts/24h (Unverified Starter)</strong> until you:
                  </p>
                  <ul className="text-[11px] text-slate-400 mt-1 space-y-0.5 list-disc list-inside">
                    <li>Add a <strong className="text-amber-300">payment card</strong> to your Meta Business account</li>
                    <li>Complete <strong className="text-amber-300">Meta Business Verification</strong> (boosts to 1K/day)</li>
                    <li>Maintain a <strong className="text-amber-300">Green quality score</strong> for 7+ days</li>
                  </ul>
                  <a
                    href="https://business.facebook.com/billing_hub"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-amber-400 hover:underline mt-1.5 inline-block"
                  >
                    Add Payment Card on Meta ↗
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions & Scaling Guide Toggle */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={() => setShowScalingGuide(!showScalingGuide)}
              className="text-xs font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1.5 cursor-pointer"
            >
              <span>📈 How to Increase Meta Limit?</span>
              <span className="text-[10px]">{showScalingGuide ? '▲ Close' : '▼ View Steps'}</span>
            </button>
            <a
              href={metaLimits?.meta_manager_url || 'https://business.facebook.com/latest/whatsapp_manager/phone_numbers'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              View on WhatsApp Manager ↗
            </a>
          </div>

          {/* Collapsible Official Meta Scaling Guide */}
          {showScalingGuide && (
            <div className="rounded-xl border border-sky-900/60 bg-sky-950/40 p-4 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <span>🏛️</span> Official Meta Tier Scaling Guidelines
                </h4>
                {metaLimits?.next_tier && (
                  <span className="text-[11px] font-bold text-sky-200 bg-sky-900/80 px-2 py-0.5 rounded-full border border-sky-700/60">
                    Next Goal: {metaLimits.next_tier.label}
                  </span>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex gap-2.5 items-start">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white">1</span>
                  <div>
                    <strong className="text-sky-200">Complete Meta Business Verification:</strong>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Verify your business legal name, address, and GST/Tax documents in Meta Business Manager. This instantly promotes your phone number from 250 to <strong>1,000 unique customers / 24 hours</strong>.
                    </p>
                    <a
                      href="https://business.facebook.com/settings/security"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-sky-400 hover:underline mt-1 inline-block"
                    >
                      Open Meta Business Verification ↗
                    </a>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white">2</span>
                  <div>
                    <strong className="text-sky-200">Maintain High Quality Rating (Green):</strong>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Ensure your templates are approved and customers don't report or block your messages. Meta evaluates your quality score over the last 7 days.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white">3</span>
                  <div>
                    <strong className="text-sky-200">Send At Least 50% of Current Limit:</strong>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      To qualify for an automatic limit bump, send broadcast campaigns or messages to at least 50% of your daily limit (e.g. 125+ unique contacts on Tier 250, or 500+ on Tier 1K) in a 24-48 hour window.
                    </p>
                    <Link to="/broadcasts/create" className="text-[11px] font-bold text-sky-400 hover:underline mt-1 inline-block">
                      Launch Broadcast Campaign →
                    </Link>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white">4</span>
                  <div>
                    <strong className="text-sky-200">Automatic Evaluation by Meta (24-48 Hours):</strong>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Once criteria are met, Meta's automated algorithms upgrade your tier to <strong>Tier 1K (1,000)</strong> ➔ <strong>Tier 10K (10,000)</strong> ➔ <strong>Tier 100K (100,000)</strong> ➔ <strong>Tier Unlimited</strong>. No support ticket needed!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Card 2: Meta Cloud Connection & Payment Balance */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 text-slate-100 p-5 shadow-md space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Meta WhatsApp Cloud</span>
              <h3 className="text-lg font-bold text-white mt-0.5 flex items-center gap-2">
                {meta?.connected ? (
                  <>
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    Connected ({meta.business_name || 'WABA'})
                  </>
                ) : (
                  <>
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                    Not Connected
                  </>
                )}
              </h3>
              {meta?.phone_number && (
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Phone: <strong className="text-slate-200">{meta.phone_number}</strong>
                </p>
              )}
            </div>
            {meta?.connected ? (
              <span className={`px-2.5 py-1 text-xs font-bold rounded-full border ${
                meta.is_balance_low ? 'bg-amber-950/80 text-amber-400 border-amber-800/60' : 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60'
              }`}>
                {meta.is_balance_low ? '⚠️ Low Balance' : '● Meta Active'}
              </span>
            ) : (
              <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                Setup Required
              </span>
            )}
          </div>

          {meta?.connected ? (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {meta.has_credit_line ? 'Meta Credit Balance' : 'Meta Billing Status'}
                </span>
                {meta.has_credit_line ? (
                  <span className="text-lg font-extrabold text-white block mt-0.5">
                    {formatCurrency(meta.credit_balance ?? 0, meta.currency ?? 'INR')}
                  </span>
                ) : (
                  <div className="mt-0.5">
                    <span className="text-base font-extrabold text-white block">
                      Pay-As-You-Go
                    </span>
                    <span className="text-[11px] text-slate-300 block font-mono">
                      Month Spend: <strong className="text-emerald-400">{formatCurrency(meta.month_spend ?? 0, meta.currency ?? 'INR')}</strong>
                    </span>
                  </div>
                )}
                <span className="text-[10px] text-slate-400 block mt-1">
                  Status: <strong className="capitalize text-emerald-400">{meta.payment_status || 'Card Active'}</strong>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Messaging Tier</span>
                <span className="text-sm font-extrabold text-white truncate block mt-0.5">
                  {meta.tier_label || meta.tier || 'Tier 1K (1,000 / day)'}
                </span>
                <span className="text-[10px] text-emerald-400 font-semibold block mt-1">
                  Quality: <strong className="capitalize text-white">{meta.quality_rating || 'Green'}</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-950 border border-dashed border-slate-800 p-3.5 text-center space-y-2">
              <p className="text-xs text-slate-400">
                Connect your WhatsApp Business Account (WABA) to sync live Meta messaging limits, verify phone numbers, and monitor payment credit balance.
              </p>
              <Link
                to="/settings/meta"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm transition-all"
              >
                Connect WhatsApp Business API →
              </Link>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            {meta?.connected ? (
              <>
                <a
                  href="https://business.facebook.com/billing_hub"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1"
                >
                  Manage Meta Payment ↗
                </a>
                <Link to="/settings/meta" className="text-xs font-bold text-red-400 hover:text-red-300">
                  Meta Setup Settings →
                </Link>
              </>
            ) : (
              <span className="text-xs text-slate-500">Official Meta Cloud API Partner</span>
            )}
          </div>
        </div>
      </div>

      {!data && !loading && (
        <Card>
          <EmptyState title="No dashboard data" description="Could not load statistics." />
        </Card>
      )}

      {/* Analytics Charts & Recent Conversations */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Daily Messages" subtitle="Last 30 days message throughput" className="lg:col-span-2">
          {lineOption ? (
            <ReactECharts option={lineOption} style={{ height: 280 }} />
          ) : (
            <EmptyState title="No message data" />
          )}
        </Card>

        <Card title="Recent Conversations" subtitle="Latest WhatsApp activity">
          {recent.length === 0 ? (
            <EmptyState title="No conversations yet" />
          ) : (
            <div className="space-y-3">
              {recent.slice(0, 6).map((c: any) => (
                <Link
                  key={c.id}
                  to={`/inbox/${c.id}`}
                  className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-slate-800/60"
                >
                  <Avatar
                    name={c.contact?.name || c.contact?.phone || 'Unknown'}
                    url={c.contact?.avatar_url}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {c.contact?.name || c.contact?.phone || 'Unknown'}
                      </span>
                      <span className="ml-2 shrink-0 text-xs text-slate-500">
                        {timeAgo(c.last_message_at)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-400">
                      {typeof c.last_message_preview === 'string'
                        ? c.last_message_preview
                        : c.last_message_preview
                        ? (c.last_message_preview as any).text || (c.last_message_preview as any).message || 'Template message'
                        : 'No messages'}
                    </p>
                  </div>
                  {c.unread_count > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white shadow-sm shadow-red-600/30">
                      {c.unread_count}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
