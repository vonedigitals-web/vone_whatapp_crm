import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '@/shared/utils/api';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatDateTime } from '@/shared/utils/formatters';

interface ImpersonationRow {
  id: number;
  admin: { id: number; name: string };
  tenant: { id: number; name: string };
  url: string;
  reason: string;
  expires_at: string;
  created_at: string;
}

interface ImpersonationPagination {
  data: ImpersonationRow[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export default function ImpersonationLog() {
  const [rows, setRows] = useState<ImpersonationRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchLogs = useCallback(() => {
    setLoading(true);
    adminApi
      .get<ImpersonationPagination>('/impersonation-log', { params: { page } })
      .then((res) => {
        setRows(res.data.data);
        setMeta(res.data.meta);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await adminApi.delete<{ message: string }>('/impersonation-log');
      setMessage({ text: res.data.message || 'Impersonation logs cleared successfully.', type: 'success' });
      fetchLogs();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to clear impersonation logs.', type: 'error' });
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  const columns = [
    {
      key: 'admin',
      label: 'Admin',
      render: (r: ImpersonationRow) => r.admin?.name || '—',
    },
    {
      key: 'tenant',
      label: 'Tenant',
      render: (r: ImpersonationRow) => r.tenant?.name || '—',
    },
    { key: 'reason', label: 'Reason', render: (r: ImpersonationRow) => r.reason || '—' },
    { key: 'expires_at', label: 'Expires', render: (r: ImpersonationRow) => formatDateTime(r.expires_at) },
    { key: 'created_at', label: 'Started', render: (r: ImpersonationRow) => formatDateTime(r.created_at) },
    {
      key: 'url',
      label: '',
      render: (r: ImpersonationRow) =>
        r.url ? (
          <a
            href={r.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sm text-red-400 hover:text-red-300 hover:underline font-medium"
          >
            Open
          </a>
        ) : (
          '—'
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
        <h1 className="text-xl font-bold text-slate-100">Impersonation Log</h1>
        {rows.length > 0 && (
          <Button
            variant="danger"
            onClick={() => setConfirmClear(true)}
          >
            🗑️ Clear Impersonation Logs
          </Button>
        )}
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No impersonation sessions"
          emptyDescription="Impersonation activity will appear here."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        onCancel={() => setConfirmClear(false)}
        onConfirm={handleClearAll}
        title="Clear Impersonation Logs"
        message="Are you sure you want to delete all impersonation history records?"
        confirmText="Yes, Clear All"
        danger
      />
    </div>
  );
}
