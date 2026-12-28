import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import type { AdminTenantRow } from '@/admin/types';
import { useImpersonate } from '@/admin/hooks/useAdminAuth';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Tabs } from '@/shared/components/ui/Tabs';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Modal } from '@/shared/components/ui/Modal';
import { Select } from '@/shared/components/ui/Select';
import { Input } from '@/shared/components/ui/Input';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatCompact, formatDate } from '@/shared/utils/formatters';

interface PaginatedTenants {
  data: AdminTenantRow[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'trial', label: 'Trial' },
  { key: 'suspended', label: 'Suspended' },
];

export default function TenantList() {
  const { impersonate, error: impersonateError } = useImpersonate();
  const [tenants, setTenants] = useState<AdminTenantRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<AdminTenantRow | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // PhonePe / Offline Payment Unlock Modal
  const [unlockTarget, setUnlockTarget] = useState<AdminTenantRow | null>(null);
  const [unlockPlanSlug, setUnlockPlanSlug] = useState('professional');
  const [unlockPaymentProvider, setUnlockPaymentProvider] = useState('phonepe_manual');
  const [unlockRefId, setUnlockRefId] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const fetchTenants = useCallback(() => {
    setLoading(true);
    adminApi
      .get<PaginatedTenants>('/tenants', {
        params: { status: status || undefined, search: search || undefined, page },
      })
      .then((res) => {
        setTenants(res.data.data);
        setMeta(res.data.meta);
      })
      .catch(() => {
        setTenants([]);
      })
      .finally(() => setLoading(false));
  }, [status, search, page]);

  useEffect(() => {
    const timer = setTimeout(fetchTenants, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchTenants, search]);

  const handleUnlock = async () => {
    if (!unlockTarget) return;
    setUnlocking(true);
    try {
      const res = await adminApi.post<{ message: string }>(`/tenants/${unlockTarget.id}/unlock-plan`, {
        plan_slug: unlockPlanSlug,
        payment_provider: unlockPaymentProvider,
        ref_id: unlockRefId,
      });
      setMessage({ text: res.data?.message || `Successfully unlocked ${unlockTarget.name}!`, type: 'success' });
      setUnlockTarget(null);
      fetchTenants();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to unlock tenant.', type: 'error' });
    } finally {
      setUnlocking(false);
    }
  };

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/tenants/${deleteTarget.id}`);
      setMessage({ text: `Workspace "${deleteTarget.name}" deleted successfully.`, type: 'success' });
      fetchTenants();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to delete workspace.', type: 'error' });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    try {
      const res = await adminApi.delete<{ message: string; deleted_count: number }>('/tenants');
      setMessage({
        text: res.data.message || 'All tenant workspaces have been deleted.',
        type: 'success',
      });
      fetchTenants();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to delete all workspaces.', type: 'error' });
    } finally {
      setDeleting(false);
      setConfirmDeleteAll(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Tenant Workspace',
      render: (row: AdminTenantRow) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-600 to-red-800 text-white font-bold text-xs flex items-center justify-center shadow-sm shrink-0">
            {(row.name || 'T')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <Link to={`/admin/tenants/${row.id}`} className="font-semibold text-slate-100 hover:text-red-400 transition-colors block truncate">
              {row.name}
            </Link>
            <span className="text-[11px] text-slate-400 font-mono">#{row.id}{row.slug ? ` · ${row.slug}` : ''}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Contact Info',
      render: (row: AdminTenantRow) => (
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-200 truncate">{row.email || '—'}</div>
          {row.phone && <div className="text-xs text-slate-400">{row.phone}</div>}
        </div>
      ),
    },
    {
      key: 'plan_name',
      label: 'Plan',
      render: (row: AdminTenantRow) => {
        const slug = (row.plan_slug || '').toLowerCase();
        if (slug.includes('enterprise')) {
          return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-950/60 text-amber-300 border border-amber-800/80">👑 Enterprise</span>;
        }
        if (slug.includes('pro')) {
          return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-red-950/60 text-red-300 border border-red-800/80">🚀 Professional</span>;
        }
        if (slug.includes('starter')) {
          return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-800 text-slate-300 border border-slate-700">🌱 Starter</span>;
        }
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">{row.plan_name || 'No Plan'}</span>;
      },
    },
    {
      key: 'payment_status',
      label: 'Payment',
      render: (row: AdminTenantRow) => {
        const ps = (row.payment_status || 'none').toLowerCase();
        if (ps === 'active' || ps === 'paid') {
          return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/80">● Paid Active</span>;
        }
        if (ps === 'trial') {
          return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-950/60 text-blue-300 border border-blue-800/80">⏱️ Free Trial</span>;
        }
        if (ps === 'cancelled' || ps === 'past_due' || ps === 'overdue') {
          return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-950/60 text-red-300 border border-red-800/80">● Expired</span>;
        }
        return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">No Subscription</span>;
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (row: AdminTenantRow) => {
        const st = (row.status || 'trial').toLowerCase();
        if (st === 'active') {
          return <Badge color="active">Active</Badge>;
        }
        if (st === 'suspended') {
          return <Badge color="cancelled">Suspended</Badge>;
        }
        return <Badge color="trial">Trial</Badge>;
      },
    },
    {
      key: 'users_count',
      label: 'Agents',
      render: (row: AdminTenantRow) => (
        <span className="font-semibold text-slate-200 text-sm">{row.users_count ?? 1}</span>
      ),
    },
    {
      key: 'contacts_count',
      label: 'Contacts',
      render: (row: AdminTenantRow) => (
        <span className="font-semibold text-slate-200 text-sm">{formatCompact(row.contacts_count ?? 0)}</span>
      ),
    },
    {
      key: 'messages_month',
      label: 'Msgs/Mo',
      render: (row: AdminTenantRow) => (
        <span className="font-medium text-slate-300 text-sm">{formatCompact(row.messages_month ?? 0)}</span>
      ),
    },
    {
      key: 'created_at',
      label: 'Joined',
      render: (row: AdminTenantRow) => (
        <span className="text-xs text-slate-400 whitespace-nowrap">{formatDate(row.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row: AdminTenantRow) => (
        <div className="flex items-center justify-end gap-1.5 flex-nowrap">
          <button
            type="button"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/80 hover:bg-emerald-900/80 whitespace-nowrap transition-colors"
            onClick={() => {
              setUnlockTarget(row);
              setUnlockPlanSlug(row.plan_slug || 'professional');
            }}
          >
            🔓 <span className="hidden sm:inline">Unlock</span>
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-950/60 text-blue-300 border border-blue-800/80 hover:bg-blue-900/80 whitespace-nowrap transition-colors"
            onClick={() => impersonate(row.id)}
          >
            🔑 <span className="hidden sm:inline">Login</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            className="px-2 py-1 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-950/60 hover:text-red-300 transition-colors whitespace-nowrap"
          >
            ✕
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`p-3 rounded-lg text-sm flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80'
              : 'bg-red-950/60 text-red-300 border border-red-800/80'
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-xs font-semibold ml-3 hover:opacity-75"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Tenants & Workspaces</h1>
          <p className="text-sm text-slate-400">Manage all registered organizations, plans, and access.</p>
        </div>
        {tenants.length > 0 && (
          <Button
            size="sm"
            variant="danger"
            onClick={() => setConfirmDeleteAll(true)}
            className="self-start sm:self-auto"
          >
            🗑️ Delete All Tenants
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <SearchBar value={search} onChange={setSearch} placeholder="Search tenants by name or email..." />
        </div>
        <Tabs
          tabs={STATUS_FILTERS.map((f) => ({ key: f.key, label: f.label }))}
          active={status}
          onChange={(key) => {
            setStatus(key);
            setPage(1);
          }}
        />
      </div>

      {impersonateError && (
        <div className="rounded-md bg-red-950/60 border border-red-800/80 px-3 py-2 text-sm text-red-300">
          {impersonateError}
        </div>
      )}

      <Card>
        <DataTable
          columns={columns}
          data={tenants}
          rowKey={(row) => row.id}
          loading={loading}
          emptyTitle="No tenants found"
          emptyDescription="Try adjusting your search or filters."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      {/* Unlock Platform Payment Modal */}
      <Modal
        open={Boolean(unlockTarget)}
        onClose={() => setUnlockTarget(null)}
        title={`🔓 Unlock Platform Payment: ${unlockTarget?.name}`}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-xs text-emerald-300 leading-relaxed">
            <p className="font-bold">📱 PhonePe / Offline Payment Activation</p>
            <p className="mt-0.5">
              This manually marks the user as <strong>Paid & Active</strong>. It bypasses online checkout and immediately unlocks Broadcasts, AI Agents, Automation Flows, and Meta templates for this workspace.
            </p>
          </div>

          <div className="space-y-3">
            <Select
              label="Select Subscription Plan"
              value={unlockPlanSlug}
              onChange={(e) => setUnlockPlanSlug(e.target.value)}
              options={[
                { value: 'professional', label: '⭐ Professional Plan (₹2,499/mo) - Flows, AI Agent, 15k Msgs' },
                { value: 'enterprise', label: '👑 Enterprise Plan (₹5,999/mo) - Unlimited Msgs & Agents' },
                { value: 'starter', label: '🌱 Starter Plan (₹999/mo) - 2k Msgs, Shared Inbox' },
              ]}
            />

            <Select
              label="Payment Method / Source"
              value={unlockPaymentProvider}
              onChange={(e) => setUnlockPaymentProvider(e.target.value)}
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
              value={unlockRefId}
              onChange={(e) => setUnlockRefId(e.target.value)}
              placeholder="e.g. PhonePe UTR / Txn ID #425891..."
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setUnlockTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={unlocking}
              onClick={handleUnlock}
              className="bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              🔓 Confirm & Unlock Access
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteOne}
        title="Delete Tenant Workspace"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}"? All associated contacts, conversations, messages, campaigns, flows, and users will be deleted.`}
        confirmText="Delete Workspace"
        danger
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onCancel={() => setConfirmDeleteAll(false)}
        onConfirm={handleDeleteAll}
        title="Delete ALL Workspaces"
        message="Are you sure you want to delete ALL tenant workspaces across the system? All tenant databases, subscriptions, user logins, and campaign histories will be wiped permanently."
        confirmText="Yes, Delete All Workspaces"
        danger
      />
    </div>
  );
}
