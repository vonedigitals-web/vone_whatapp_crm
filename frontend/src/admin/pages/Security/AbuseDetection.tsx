import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatDateTime, formatNumber } from '@/shared/utils/formatters';

interface AbuseRow {
  id: number;
  tenant_id: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  reasons: string;
  score: number;
  period_key: string;
  created_at: string;
}

interface AbusePagination {
  data: AbuseRow[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

const severityColor = (s: string) => {
  if (s === 'high' || s === 'critical') return 'failed';
  if (s === 'medium') return 'trial';
  return 'resolved';
};

export default function AbuseDetection() {
  const [rows, setRows] = useState<AbuseRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchAbuse = useCallback(() => {
    setLoading(true);
    adminApi
      .get<AbusePagination>('/abuse', { params: { page } })
      .then((res) => {
        setRows(res.data.data);
        setMeta(res.data.meta);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    fetchAbuse();
  }, [fetchAbuse]);

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await adminApi.delete<{ message: string }>('/security/abuse');
      setMessage({ text: res.data.message || 'Abuse records cleared successfully.', type: 'success' });
      fetchAbuse();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to clear abuse records.', type: 'error' });
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  const columns = [
    { key: 'id', label: 'ID', render: (r: AbuseRow) => `#${r.id}` },
    {
      key: 'tenant_id',
      label: 'Tenant',
      render: (r: AbuseRow) => (
        <Link to={`/admin/tenants/${r.tenant_id}`} className="font-medium text-red-400 hover:text-red-300 hover:underline">
          Tenant #{r.tenant_id}
        </Link>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (r: AbuseRow) => <Badge color={severityColor(r.severity)}>{r.severity}</Badge>,
    },
    { key: 'score', label: 'Score', render: (r: AbuseRow) => formatNumber(r.score) },
    { key: 'reasons', label: 'Reasons', render: (r: AbuseRow) => r.reasons || '—' },
    { key: 'period_key', label: 'Period', render: (r: AbuseRow) => r.period_key || '—' },
    { key: 'created_at', label: 'Detected', render: (r: AbuseRow) => formatDateTime(r.created_at) },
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
        <h1 className="text-xl font-bold text-slate-100">Abuse Detection</h1>
        {rows.length > 0 && (
          <Button
            variant="danger"
            onClick={() => setConfirmClear(true)}
          >
            🗑️ Clear All Abuse Records
          </Button>
        )}
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No abuse flags"
          emptyDescription="No suspicious activity detected."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        onCancel={() => setConfirmClear(false)}
        onConfirm={handleClearAll}
        title="Clear All Abuse Records"
        message="Are you sure you want to permanently clear all abuse detection flags and records?"
        confirmText="Yes, Clear All"
        danger
      />
    </div>
  );
}
