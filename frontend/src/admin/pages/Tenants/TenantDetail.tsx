import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import { useImpersonate } from '@/admin/hooks/useAdminAuth';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Tabs } from '@/shared/components/ui/Tabs';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Spinner } from '@/shared/components/ui/Spinner';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Select } from '@/shared/components/ui/Select';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import {
  formatNumber,
  formatCompact,
  formatDateTime,
  formatCurrency,
  formatDate,
  timeAgo,
} from '@/shared/utils/formatters';

interface Waba {
  id: number;
  waba_id?: string;
  business_name?: string;
  status: string;
  quality_rating?: string;
  tier?: string;
  credit_balance?: number | string | null;
  currency?: string;
  payment_method_status?: string;
  name?: string;
}

interface PhoneNumber {
  id: number;
  display_phone: string;
  display_phone_number?: string;
  phone_number_id?: string;
  verified_name?: string;
  status?: string;
  quality_rating?: string;
  is_primary?: boolean;
}

interface RecentMessage {
  id: number;
  direction: 'inbound' | 'outbound';
  type: string;
  content: string | Record<string, unknown> | null;
  status: string;
  created_at: string;
}

interface TenantUser {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  is_online: boolean;
  created_at: string;
}

interface TenantSummary {
  id: number;
  name: string;
  business_name?: string;
  slug: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  business_category?: string | null;
  timezone?: string | null;
  currency?: string | null;
  status: string;
  trial_ends_at?: string | null;
  last_login_at?: string | null;
  created_at?: string | null;
  payment_status: string;
  plan_name?: string;
  plan_slug?: string | null;
  latest_invoice?: {
    amount: number;
    currency: string;
    status: string;
    due_at?: string | null;
    paid_at?: string | null;
  } | null;
}

interface TenantDetail {
  tenant: TenantSummary;
  counts: { contacts: number; messages: number; templates: number; conversations: number };
  subscription?: {
    messages_used?: number;
    current_period_end?: string;
    current_period_start?: string;
    auto_renew?: boolean;
    plan?: { name?: string; message_quota?: number; price?: number; currency?: string };
  } | null;
  users: TenantUser[];
  wabas: Waba[];
  phone_numbers: PhoneNumber[];
  meta: { connected: boolean };
  ai_config?: Record<string, unknown> | null;
  usage: Record<string, number>;
  recent_messages: RecentMessage[];
  activity?: {
    users_count?: number;
    contacts_count?: number;
    conversations_count?: number;
  } | null;
}

interface ContactRow {
  id: number;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  tags?: string[] | null;
  source?: string | null;
  opt_in_status?: string | null;
  created_at: string;
  last_message_at?: string | null;
}

interface ConversationRow {
  id: number;
  status: string;
  chat_mode?: string;
  last_message_at?: string | null;
  last_message_preview?: string | null;
  contact?: { id: number; name?: string | null; phone?: string | null } | null;
  assignedAgent?: { id: number; name?: string | null } | null;
}

interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

const TABS = [
  { key: 'usage', label: 'Overview' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'conversations', label: 'Conversations' },
  { key: 'messages', label: 'Recent Messages' },
  { key: 'wabas', label: 'WABAs' },
  { key: 'phones', label: 'Phone Numbers' },
  { key: 'users', label: 'Users' },
];

const CONV_STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Pending' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'needs_human', label: 'Needs Human' },
];

function messageText(content: string | Record<string, unknown> | null): string {
  if (content == null) return '—';
  if (typeof content === 'string') return content || '—';
  const text = (content as Record<string, unknown>).text;
  return typeof text === 'string' ? text : JSON.stringify(content);
}

function paymentColor(status: string): string {
  if (status === 'active') return 'active';
  if (status === 'trial') return 'trial';
  if (status === 'cancelled' || status === 'past_due' || status === 'overdue') return 'cancelled';
  return 'pending';
}

export default function TenantDetail() {
  const { id } = useParams<{ id: string }>();
  const { impersonate } = useImpersonate();
  const [tenant, setTenant] = useState<TenantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('usage');

  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsMeta, setContactsMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [contactPage, setContactPage] = useState(1);
  const [contactSearch, setContactSearch] = useState('');

  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [convMeta, setConvMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [convPage, setConvPage] = useState(1);
  const [convStatus, setConvStatus] = useState('');

  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockPlanSlug, setUnlockPlanSlug] = useState('professional');
  const [paymentProvider, setPaymentProvider] = useState('phonepe_manual');
  const [txRef, setTxRef] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const handleUnlockPlan = async () => {
    if (!id) return;
    setUnlocking(true);
    try {
      await adminApi.post(`/tenants/${id}/unlock-plan`, {
        plan_slug: unlockPlanSlug,
        payment_provider: paymentProvider,
        reference_id: txRef || undefined,
        amount: amountPaid ? parseFloat(amountPaid) : undefined,
      });
      const res = await adminApi.get(`/tenants/${id}`);
      const raw = res.data;
      setTenant(raw?.data ?? raw);
      setUnlockModalOpen(false);
      alert(`🎉 Platform unlocked successfully with ${unlockPlanSlug.toUpperCase()} plan via ${paymentProvider.replace('_', ' ').toUpperCase()}! All features are now active.`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to unlock tenant.');
    } finally {
      setUnlocking(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    adminApi
      .get(`/tenants/${id}`)
      .then((res) => {
        const raw = res.data;
        const d = raw?.data ?? raw;
        setTenant(d);
      })
      .catch(() => setTenant(null))
      .finally(() => setLoading(false));
  }, [id]);

  const fetchContacts = useCallback(() => {
    if (!id) return;
    setContactsLoading(true);
    adminApi
      .get<Paginated<ContactRow>>(`/tenants/${id}/contacts`, {
        params: { search: contactSearch || undefined, page: contactPage },
      })
      .then((res) => {
        setContacts(res.data.data);
        setContactsMeta(res.data.meta);
      })
      .catch(() => setContacts([]))
      .finally(() => setContactsLoading(false));
  }, [id, contactSearch, contactPage]);

  useEffect(() => {
    if (activeTab !== 'contacts') return;
    const t = setTimeout(fetchContacts, contactSearch ? 300 : 0);
    return () => clearTimeout(t);
  }, [activeTab, fetchContacts, contactSearch]);

  const fetchConversations = useCallback(() => {
    if (!id) return;
    setConversationsLoading(true);
    adminApi
      .get<Paginated<ConversationRow>>(`/tenants/${id}/conversations`, {
        params: { status: convStatus || undefined, page: convPage },
      })
      .then((res) => {
        setConversations(res.data.data);
        setConvMeta(res.data.meta);
      })
      .catch(() => setConversations([]))
      .finally(() => setConversationsLoading(false));
  }, [id, convStatus, convPage]);

  useEffect(() => {
    if (activeTab !== 'conversations') return;
    fetchConversations();
  }, [activeTab, fetchConversations]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!tenant) {
    return (
      <Card>
        <p className="py-12 text-center text-gray-500">Unable to load tenant details.</p>
      </Card>
    );
  }

  const t = tenant.tenant;
  const sub = tenant.subscription;
  const used = tenant.usage?.messages ?? sub?.messages_used ?? 0;
  const quota = sub?.plan?.message_quota ?? 0;
  const percent = quota ? Math.min(100, Math.round((used / quota) * 100)) : 0;
  const admins = tenant.users.filter((u) => u.role === 'admin');
  const contactPerson = admins[0]?.name || t.email || '—';

  const messageColumns = [
    { key: 'direction', label: 'Direction', render: (r: RecentMessage) => <Badge color={r.direction === 'inbound' ? 'pending' : 'active'}>{r.direction}</Badge> },
    { key: 'content', label: 'Message', render: (r: RecentMessage) => <span className="block max-w-md truncate">{messageText(r.content)}</span> },
    { key: 'type', label: 'Type', render: (r: RecentMessage) => <span className="capitalize">{r.type || '—'}</span> },
    { key: 'status', label: 'Status' },
    { key: 'created_at', label: 'Time', render: (r: RecentMessage) => formatDateTime(r.created_at) },
  ];

  const contactColumns = [
    {
      key: 'name',
      label: 'Contact',
      render: (r: ContactRow) => (
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">{r.name || 'Unnamed'}</div>
          {r.phone && <div className="text-xs text-slate-400">{r.phone}</div>}
        </div>
      ),
    },
    { key: 'email', label: 'Email', render: (r: ContactRow) => r.email || '—' },
    {
      key: 'tags',
      label: 'Tags',
      render: (r: ContactRow) =>
        r.tags?.length ? (
          <div className="flex flex-wrap gap-1">
            {r.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-xs text-slate-300">{tag}</span>
            ))}
          </div>
        ) : (
          <span className="text-slate-500">—</span>
        ),
    },
    { key: 'opt_in_status', label: 'Opt-in', render: (r: ContactRow) => (r.opt_in_status ? <Badge color={r.opt_in_status === 'opted_in' ? 'active' : 'pending'}>{r.opt_in_status}</Badge> : '—') },
    { key: 'last_message_at', label: 'Last Activity', render: (r: ContactRow) => <span className="text-slate-400">{timeAgo(r.last_message_at)}</span> },
    { key: 'created_at', label: 'Added', render: (r: ContactRow) => formatDate(r.created_at) },
  ];

  const conversationColumns = [
    {
      key: 'contact',
      label: 'Contact',
      render: (r: ConversationRow) => (
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">{r.contact?.name || 'Unnamed'}</div>
          <div className="text-xs text-slate-400">{r.contact?.phone || '—'}</div>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (r: ConversationRow) => <Badge color={r.status}>{r.status}</Badge> },
    { key: 'chat_mode', label: 'Mode', render: (r: ConversationRow) => <Badge color={r.chat_mode === 'human' ? 'trial' : 'open'}>{r.chat_mode || '—'}</Badge> },
    { key: 'last_message_preview', label: 'Last Message', render: (r: ConversationRow) => <span className="block max-w-sm truncate text-slate-400">{r.last_message_preview || '—'}</span> },
    { key: 'assignedAgent', label: 'Assigned', render: (r: ConversationRow) => r.assignedAgent?.name || '—' },
    { key: 'last_message_at', label: 'Last Active', render: (r: ConversationRow) => <span className="text-slate-400">{timeAgo(r.last_message_at)}</span> },
  ];

  const userColumns = [
    { key: 'name', label: 'Name', render: (r: TenantUser) => <span className="font-medium text-slate-100">{r.name}</span> },
    { key: 'email', label: 'Email', render: (r: TenantUser) => r.email || '—' },
    { key: 'role', label: 'Role', render: (r: TenantUser) => <Badge color={r.role === 'admin' ? 'trial' : 'pending'}>{r.role}</Badge> },
    { key: 'is_active', label: 'Status', render: (r: TenantUser) => <Badge color={r.is_active ? 'active' : 'cancelled'}>{r.is_active ? 'Active' : 'Disabled'}</Badge> },
    { key: 'created_at', label: 'Joined', render: (r: TenantUser) => formatDate(r.created_at) },
  ];

  const wabaColumns = [
    {
      key: 'business_name',
      label: 'WABA Name & ID',
      render: (r: Waba) => (
        <div>
          <div className="font-semibold text-slate-900">{r.business_name || r.name || 'WABA'}</div>
          <div className="font-mono text-xs text-slate-400">{r.waba_id || r.id}</div>
        </div>
      ),
    },
    {
      key: 'tier',
      label: 'Messaging Tier',
      render: (r: Waba) => (
        <span className="font-medium text-xs text-slate-700 bg-slate-100 px-2 py-1 rounded">{r.tier || 'TIER_1K'}</span>
      ),
    },
    {
      key: 'credit_balance',
      label: 'Meta Balance',
      render: (r: Waba) => (
        <div>
          <div className="font-bold text-slate-900">{formatCurrency(Number(r.credit_balance || 0), r.currency || 'INR')}</div>
          <div className="text-[10px] text-slate-500 capitalize">Method: {r.payment_method_status || 'Active'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status & Quality',
      render: (r: Waba) => (
        <div className="flex items-center gap-1.5">
          <Badge color={r.status === 'active' ? 'green' : 'amber'}>{r.status || 'Active'}</Badge>
          <span className="text-xs text-emerald-600 font-semibold uppercase">{r.quality_rating || 'Green'}</span>
        </div>
      ),
    },
  ];

  const infoItem = (label: string, value: React.ReactNode) => (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className="text-sm font-medium text-slate-100 mt-0.5 break-words">{value}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-100 truncate">{t.name}</h1>
          <p className="text-sm text-slate-400 truncate">{t.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge color={t.status}>{t.status}</Badge>
          <Badge color={t.payment_status === 'active' ? 'active' : 'trial'}>{t.plan_name || 'No plan'}</Badge>
          <Button size="sm" variant="outline" onClick={() => impersonate(t.id)}>
            Impersonate
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setUnlockPlanSlug(t.plan_slug || 'professional');
              setUnlockModalOpen(true);
            }}
            className="bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <span>🔓</span>
            <span>Unlock Platform (PhonePe / Offline)</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
        <StatsCard label="Contacts" value={formatNumber(tenant.counts?.contacts ?? 0)} color="red" />
        <StatsCard label="Conversations" value={formatNumber(tenant.counts?.conversations ?? 0)} color="red" />
        <StatsCard label="Messages" value={formatNumber(tenant.counts?.messages ?? 0)} color="red" />
        <StatsCard label="Templates" value={formatNumber(tenant.counts?.templates ?? 0)} color="red" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-200">Message Quota Usage</h2>
            <span className="text-sm text-slate-400">
              {formatCompact(used)} / {formatCompact(quota)} ({percent}%)
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full ${percent >= 90 ? 'bg-red-500' : percent >= 70 ? 'bg-amber-500' : 'bg-red-600'}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          {(sub?.current_period_start || sub?.current_period_end) && (
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
              {sub.current_period_start && <span>Period start: {formatDate(sub.current_period_start)}</span>}
              {sub.current_period_end && <span>Period end: {formatDate(sub.current_period_end)}</span>}
              <span>
                Auto-renew: <Badge color={sub?.auto_renew ? 'active' : 'cancelled'}>{sub?.auto_renew ? 'On' : 'Off'}</Badge>
              </span>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold text-slate-200">Subscription & Payment</h2>
          <div className="space-y-3">
            {infoItem('Plan', t.plan_name || 'No plan')}
            {infoItem('Payment Status', <Badge color={paymentColor(t.payment_status)}>{t.payment_status || 'none'}</Badge>)}
            {t.latest_invoice && (
              infoItem(
                'Latest Invoice',
                <span>
                  {formatCurrency(t.latest_invoice.amount, t.latest_invoice.currency)} ·{' '}
                  <Badge color={t.latest_invoice.status === 'paid' ? 'active' : 'pending'}>{t.latest_invoice.status}</Badge>
                  {t.latest_invoice.due_at && <span className="text-xs text-slate-400"> due {formatDate(t.latest_invoice.due_at)}</span>}
                </span>
              )
            )}
            {t.trial_ends_at && infoItem('Trial ends', formatDate(t.trial_ends_at))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-slate-200">Account</h2>
          <div className="space-y-3">
            {infoItem('Contact Person', contactPerson)}
            {infoItem('Phone', t.phone || '—')}
            {infoItem('Business Category', t.business_category || '—')}
            {infoItem('Website', t.website || '—')}
            {infoItem('Timezone', t.timezone || '—')}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold text-slate-200">Activity</h2>
          <div className="space-y-3">
            {infoItem('Joined', t.created_at ? formatDate(t.created_at) : '—')}
            {infoItem('Last Login', t.last_login_at ? formatDateTime(t.last_login_at) : '—')}
            {infoItem('Meta Connection', <Badge color={tenant.meta?.connected ? 'active' : 'cancelled'}>{tenant.meta?.connected ? 'Connected' : 'Not connected'}</Badge>)}
            {infoItem('AI Agent', <Badge color={tenant.ai_config ? 'active' : 'cancelled'}>{tenant.ai_config ? 'Configured' : 'Not configured'}</Badge>)}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold text-slate-200">Phone Numbers</h2>
          <div className="space-y-2">
            {tenant.phone_numbers?.length ? (
              tenant.phone_numbers.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-950 border border-slate-800 px-3 py-2">
                  <span className="text-sm font-medium text-slate-100">{p.display_phone || p.display_phone_number || '—'}</span>
                  {p.is_primary && <Badge color="active">Primary</Badge>}
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No phone numbers connected.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="flex justify-between">
        <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
      </div>

      <Card>
        {activeTab === 'usage' && (
          <div className="space-y-4">
            {/* Quick stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                <div className="text-xs text-slate-400">Total Users</div>
                <div className="text-xl font-bold text-slate-100">{tenant.activity?.users_count ?? (tenant.users || []).length}</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                <div className="text-xs text-slate-400">Total Contacts</div>
                <div className="text-xl font-bold text-slate-100">{tenant.activity?.contacts_count ?? 0}</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                <div className="text-xs text-slate-400">Conversations</div>
                <div className="text-xl font-bold text-slate-100">{tenant.activity?.conversations_count ?? 0}</div>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3">
                <div className="text-xs text-slate-400">Active WABAs</div>
                <div className="text-xl font-bold text-slate-100">{(tenant.wabas || []).filter(w => w.status === 'connected' || w.status === 'active').length}</div>
              </div>
            </div>

            {/* Connected Phone Numbers with status */}
            {(tenant.phone_numbers || []).length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-200">Phone Numbers</h3>
                <div className="space-y-1.5">
                  {(tenant.phone_numbers || []).map(p => (
                    <div key={p.id} className="flex items-center justify-between rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-slate-200">{p.display_phone || p.display_phone_number || p.phone_number_id}</span>
                        {p.verified_name && <span className="text-xs text-slate-400">({p.verified_name})</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge color={p.status === 'connected' ? 'active' : 'pending'}>{p.status || 'unknown'}</Badge>
                        {p.quality_rating && (
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                            p.quality_rating === 'GREEN' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80' :
                            p.quality_rating === 'YELLOW' ? 'bg-amber-950/60 text-amber-300 border border-amber-800/80' : 'bg-red-950/60 text-red-300 border border-red-800/80'
                          }`}>
                            {p.quality_rating}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Team members */}
            {(tenant.users || []).length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-200">Team Members</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(tenant.users || []).map(u => (
                    <div key={u.id} className="flex items-center gap-2.5 rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                      <div className="relative shrink-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200">
                          {u.name?.[0]?.toUpperCase() || '?'}
                        </div>
                        {u.is_online && <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-slate-900" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-100 truncate">{u.name}</div>
                        <div className="text-xs text-slate-400 truncate">{u.email}</div>
                      </div>
                      <Badge color={u.role === 'admin' ? 'trial' : 'pending'}>{u.role}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No team members found.</p>
            )}

            {tenant.ai_config && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-200">AI Agent Config</h3>
                <div className="space-y-2 text-sm text-slate-400">
                  <div>Model: <span className="font-medium text-slate-100">{String(tenant.ai_config.model || '—')}</span></div>
                  <div>Mode: <span className="capitalize font-medium text-slate-100">{String(tenant.ai_config.mode || 'auto')}</span></div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'contacts' && (
          <div className="space-y-3">
            <div className="w-full sm:max-w-sm">
              <SearchBar value={contactSearch} onChange={setContactSearch} placeholder="Search contacts..." />
            </div>
            <DataTable
              columns={contactColumns}
              data={contacts}
              rowKey={(r) => r.id}
              loading={contactsLoading}
              emptyTitle="No contacts"
              emptyDescription="This tenant has no contacts yet."
            />
            <Pagination page={contactPage} lastPage={contactsMeta.last_page} onPageChange={setContactPage} />
          </div>
        )}

        {activeTab === 'conversations' && (
          <div className="space-y-3">
            <div className="w-full sm:w-56">
              <Select
                label=""
                value={convStatus}
                onChange={(e) => {
                  setConvStatus(e.target.value);
                  setConvPage(1);
                }}
                options={CONV_STATUSES}
              />
            </div>
            <DataTable
              columns={conversationColumns}
              data={conversations}
              rowKey={(r) => r.id}
              loading={conversationsLoading}
              emptyTitle="No conversations"
              emptyDescription="This tenant has no conversations yet."
            />
            <Pagination page={convPage} lastPage={convMeta.last_page} onPageChange={setConvPage} />
          </div>
        )}

        {activeTab === 'messages' && (
          <DataTable
            columns={messageColumns}
            data={tenant.recent_messages || []}
            rowKey={(r) => r.id}
            emptyTitle="No recent messages"
          />
        )}

        {activeTab === 'wabas' && (
          <DataTable
            columns={wabaColumns}
            data={tenant.wabas || []}
            rowKey={(r) => r.id}
            emptyTitle="No WABAs Connected"
          />
        )}

        {activeTab === 'phones' && (
          <DataTable
            columns={[{ key: 'display_phone', label: 'Phone Number', render: (r: PhoneNumber) => r.display_phone || r.display_phone_number || '—' }]}
            data={tenant.phone_numbers || []}
            rowKey={(r) => r.id}
            emptyTitle="No phone numbers"
          />
        )}

        {activeTab === 'users' && (
          <DataTable
            columns={userColumns}
            data={tenant.users || []}
            rowKey={(r) => r.id}
            emptyTitle="No users"
            emptyDescription="This tenant has no user accounts."
          />
        )}
      </Card>

      <Modal
        open={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        title={`🔓 Unlock Platform Payment — ${t.name}`}
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-800/80 p-3 text-sm text-emerald-300 leading-relaxed">
            <strong>Direct Payment Activation:</strong> Use this when the tenant has completed payment via PhonePe, UPI, QR code, or manual transfer. This will immediately unlock the entire WhatsApp CRM platform (Broadcast Campaigns, AI Agent, Flow Builder, Live Inbox, Templates, and Multi-Agent access) for 2 years.
          </div>

          <div className="space-y-3">
            <Select
              label="Select Plan to Unlock"
              value={unlockPlanSlug}
              onChange={(e) => setUnlockPlanSlug(e.target.value)}
              options={[
                { value: 'professional', label: '🚀 Professional Plan (₹2,499/mo) - Recommended / Full Access' },
                { value: 'enterprise', label: '👑 Enterprise Plan (₹5,999/mo) - Unlimited Msgs & Agents' },
                { value: 'starter', label: '🌱 Starter Plan (₹999/mo) - 2k Msgs, Shared Inbox' },
              ]}
            />

            <Select
              label="Payment Method / Source"
              value={paymentProvider}
              onChange={(e) => setPaymentProvider(e.target.value)}
              options={[
                { value: 'phonepe_manual', label: '📱 PhonePe (UPI / QR Code)' },
                { value: 'gpay_manual', label: '💳 Google Pay / Paytm (UPI)' },
                { value: 'bank_transfer', label: '🏦 Direct Bank Transfer (NEFT / IMPS)' },
                { value: 'cash_offline', label: '💵 Offline Cash / Direct' },
                { value: 'paid', label: '✨ Admin Free Grant / Lifetime' },
              ]}
            />

            <Input
              label="Payment Reference / Transaction UTR (Optional)"
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              placeholder="e.g. PhonePe UTR / Txn ID #425891..."
            />

            <Input
              label="Amount Paid (₹ INR) (Optional)"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder="e.g. 2499"
              type="number"
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setUnlockModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={unlocking}
              onClick={handleUnlockPlan}
              className="bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              🔓 Confirm & Unlock Access
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
