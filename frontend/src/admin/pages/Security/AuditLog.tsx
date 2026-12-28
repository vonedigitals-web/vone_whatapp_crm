import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Card } from '@/shared/components/ui/Card';
import { Select } from '@/shared/components/ui/Select';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Modal } from '@/shared/components/ui/Modal';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatDateTime, timeAgo } from '@/shared/utils/formatters';

interface AuditRow {
  id: number;
  raw_action: string;
  title: string;
  category: string;
  icon: string;
  badge_color: 'active' | 'cancelled' | 'pending' | 'trial' | 'open' | 'info' | 'completed' | 'failed' | 'resolved';
  summary: string;
  admin: { id: number | null; name: string; email?: string | null } | null;
  tenant_id: number | null;
  tenant: { id: number; business_name?: string | null; slug?: string; status?: string } | null;
  entity_type?: string;
  entity_id?: number | null;
  details: Record<string, unknown> | string | null;
  ip_address: string;
  created_at: string;
}

interface AuditPagination {
  data: AuditRow[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export default function AuditLog() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [selectedRow, setSelectedRow] = useState<AuditRow | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchLog = useCallback(() => {
    setLoading(true);
    adminApi
      .get<AuditPagination>('/audit-log', {
        params: {
          search: search || undefined,
          action: action || undefined,
          page,
        },
      })
      .then((res) => {
        setRows(res.data.data || []);
        setMeta(res.data.meta || { current_page: 1, last_page: 1, per_page: 25, total: 0 });
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [search, action, page]);

  useEffect(() => {
    const timer = setTimeout(fetchLog, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchLog, search]);

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await adminApi.delete<{ message: string }>('/security/audit-log');
      setMessage({ text: res.data.message || 'Audit logs cleared successfully.', type: 'success' });
      fetchLog();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to clear audit logs.', type: 'error' });
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  const columns = [
    {
      key: 'action',
      label: 'Action & Event',
      render: (r: AuditRow) => (
        <div className="flex items-start gap-2.5">
          <span className="text-xl shrink-0 mt-0.5" role="img" aria-label={r.title}>
            {r.icon || '📋'}
          </span>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-slate-100 text-sm">{r.title || r.raw_action}</span>
              <Badge color={r.badge_color || 'info'}>
                {r.category || 'action'}
              </Badge>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
              {r.summary || r.raw_action}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'tenant',
      label: 'Target Workspace',
      render: (r: AuditRow) => {
        if (r.tenant || r.tenant_id) {
          const tid = r.tenant?.id || r.tenant_id;
          const tname = r.tenant?.business_name || r.tenant?.slug || `Tenant #${tid}`;
          return (
            <Link
              to={`/admin/tenants/${tid}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 hover:text-blue-900 transition-colors border border-blue-200"
            >
              <span>🏢</span>
              <span className="truncate max-w-[140px]">{tname}</span>
              <span className="text-[10px] text-blue-500 font-mono">#{tid}</span>
            </Link>
          );
        }
        if (r.entity_type && r.entity_type !== 'system') {
          return (
            <span className="inline-flex items-center gap-1 text-xs text-gray-600 font-mono bg-gray-100 px-2 py-0.5 rounded">
              {r.entity_type} {r.entity_id ? `#${r.entity_id}` : ''}
            </span>
          );
        }
        return (
          <span className="text-xs text-gray-400 italic">🌐 Global Platform</span>
        );
      },
    },
    {
      key: 'admin',
      label: 'Admin User',
      render: (r: AuditRow) => (
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-full bg-slate-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {r.admin?.name?.[0]?.toUpperCase() || 'A'}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-100 truncate">
              {r.admin?.name || 'Super Admin'}
            </div>
            {r.admin?.email && (
              <div className="text-[11px] text-slate-500 truncate">{r.admin.email}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'ip_address',
      label: 'IP / Source',
      render: (r: AuditRow) => (
        <span className="text-xs font-mono text-slate-300 bg-slate-950 border border-slate-800 px-1.5 py-0.5 rounded">
          {r.ip_address || '—'}
        </span>
      ),
    },
    {
      key: 'created_at',
      label: 'Timestamp',
      render: (r: AuditRow) => (
        <div className="text-right">
          <div className="text-xs text-slate-100 font-medium">{formatDateTime(r.created_at)}</div>
          <div className="text-[11px] text-slate-500">{timeAgo(r.created_at)}</div>
        </div>
      ),
    },
    {
      key: 'details_btn',
      label: '',
      render: (r: AuditRow) => (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setSelectedRow(r)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded transition-colors"
          >
            Details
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
          <h1 className="text-xl font-bold text-slate-100">Security & Audit Log</h1>
          <p className="text-sm text-slate-400">
            Comprehensive history of all administrative actions, workspace access, and platform changes.
          </p>
        </div>
        {rows.length > 0 && (
          <Button
            variant="danger"
            onClick={() => setConfirmClear(true)}
            className="self-start sm:self-auto"
          >
            🗑️ Clear All Logs
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-full sm:max-w-sm flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search action, admin, tenant, or IP..."
          />
        </div>
        <div className="w-full sm:w-64">
          <Select
            label=""
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Action Types' },
              { value: 'impersonate', label: '🎭 Workspace Impersonation' },
              { value: 'login', label: '🔑 Admin Logins' },
              { value: 'tenant', label: '🏢 Workspace Updates' },
              { value: 'suspend', label: '🚫 Workspace Suspensions' },
              { value: 'activate', label: '✅ Workspace Activations' },
              { value: 'settings', label: '⚙️ Platform Settings' },
              { value: 'announcement', label: '📢 Announcements' },
              { value: 'users', label: '👥 User Management' },
            ]}
          />
        </div>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No audit entries found"
          emptyDescription="There are no security audit log records matching the selected filters."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      {/* Details View Modal */}
      <Modal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedRow(null)}
        title="Audit Event Details"
        size="md"
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setSelectedRow(null)}>
              Close
            </Button>
          </div>
        }
      >
        {selectedRow && (
          <div className="space-y-4 text-sm text-slate-300">
            <div className="flex items-center gap-2 p-3 bg-slate-950 rounded-lg border border-slate-800">
              <span className="text-2xl">{selectedRow.icon}</span>
              <div>
                <div className="font-bold text-slate-100 text-base">{selectedRow.title}</div>
                <div className="text-xs text-slate-400 font-mono mt-0.5">{selectedRow.raw_action}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-800">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Admin</span>
                <span className="font-medium text-slate-100">{selectedRow.admin?.name || 'Super Admin'}</span>
                {selectedRow.admin?.email && (
                  <span className="text-xs text-slate-400 block">{selectedRow.admin.email}</span>
                )}
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Timestamp</span>
                <span className="font-medium text-slate-100">{formatDateTime(selectedRow.created_at)}</span>
                <span className="text-xs text-slate-400 block">({timeAgo(selectedRow.created_at)})</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Target Workspace</span>
                {selectedRow.tenant ? (
                  <span className="font-medium text-red-400">
                    {selectedRow.tenant.business_name || selectedRow.tenant.slug} (#{selectedRow.tenant.id})
                  </span>
                ) : (
                  <span className="text-slate-400 italic">
                    {selectedRow.entity_type ? `${selectedRow.entity_type} #${selectedRow.entity_id}` : 'Global / Platform'}
                  </span>
                )}
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Source IP</span>
                <span className="font-mono text-slate-100">{selectedRow.ip_address}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Summary Description
              </span>
              <p className="text-sm bg-red-950/40 p-2.5 rounded border border-red-900/60 text-red-300">
                {selectedRow.summary || 'Administrative action logged by the security monitor.'}
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                Metadata & Payload
              </span>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto max-h-64">
                {JSON.stringify(selectedRow.details, null, 2) || 'No extra payload'}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmClear}
        onCancel={() => setConfirmClear(false)}
        onConfirm={handleClearAll}
        title="Clear All Audit Logs"
        message="Are you sure you want to permanently delete all audit log records? This action cannot be undone."
        confirmText="Yes, Clear All"
        danger
      />
    </div>
  );
}
