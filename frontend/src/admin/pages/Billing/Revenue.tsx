import { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { adminApi } from '@/shared/utils/api';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { DataTable } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatCurrency, formatNumber, formatDateTime } from '@/shared/utils/formatters';

interface RevenueData {
  mrr?: number;
  pending_invoices_amount?: number;
  revenue_by_plan?: { plan: string; amount: number }[];
  recent_invoices?: {
    id: number;
    tenant_name?: string;
    plan_name?: string;
    amount: number;
    status: string;
    created_at: string;
  }[];
}

export default function Revenue() {
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .get<any>('/billing/revenue')
      .then((res) => {
        const raw = res.data?.data ? res.data.data : res.data;
        setData({
          mrr: raw?.mrr ?? 0,
          pending_invoices_amount: raw?.pending_invoices_amount ?? 0,
          revenue_by_plan: Array.isArray(raw?.revenue_by_plan)
            ? raw.revenue_by_plan
            : Array.isArray(raw?.planDistribution)
            ? raw.planDistribution.map((p: any) => ({ plan: p.name, amount: Number(p.price_monthly ?? p.monthly_price ?? 0) * (p.active_count ?? 1) }))
            : [],
          recent_invoices: Array.isArray(raw?.recent_invoices)
            ? raw.recent_invoices
            : Array.isArray(raw?.failedPayments)
            ? raw.failedPayments
            : [],
        });
      })
      .catch(() => setData({ mrr: 0, pending_invoices_amount: 0, revenue_by_plan: [], recent_invoices: [] }))
      .finally(() => setLoading(false));
  }, []);

  if (loading && !data) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const plans = data?.revenue_by_plan ?? [];
  const planOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: {
      type: 'category',
      data: plans.map((r) => r.plan),
      axisLabel: { color: '#94a3b8' },
      axisLine: { lineStyle: { color: '#334155' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#94a3b8' },
      splitLine: { lineStyle: { color: '#1e293b' } },
    },
    series: [{ type: 'bar', data: plans.map((r) => r.amount), itemStyle: { color: '#dc2626' } }],
  };

  const invoiceColumns = [
    { key: 'id', label: '#', render: (r: any) => <span className="text-slate-400 font-mono text-xs">#{r.id}</span> },
    { key: 'tenant_name', label: 'Tenant', render: (r: any) => <span className="font-medium text-slate-200 text-xs">{r.tenant?.business_name || r.tenant_name || r.plan_name || '—'}</span> },
    { key: 'amount', label: 'Amount', render: (r: any) => <span className="font-semibold text-slate-100 whitespace-nowrap">{formatCurrency(r.amount ?? r.total ?? 0)}</span> },
    { key: 'status', label: 'Status', render: (r: any) => (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
        r.status === 'paid' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80' : 'bg-amber-950/60 text-amber-300 border border-amber-800/80'
      }`}>{r.status}</span>
    )},
    { key: 'created_at', label: 'Date', render: (r: any) => <span className="text-xs text-slate-400 whitespace-nowrap">{formatDateTime(r.created_at)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatsCard label="MRR" value={data ? formatCurrency(data.mrr ?? 0) : '—'} color="red" />
        <StatsCard label="Pending Invoices" value={data ? formatCurrency(data.pending_invoices_amount ?? 0) : '—'} color="red" />
        <StatsCard label="Active Plans" value={formatNumber(plans.length)} color="red" />
      </div>

      <Card title="Revenue by Plan" subtitle="Monthly recurring revenue per plan">
        {plans.length > 0 ? (
          <ReactECharts option={planOption} style={{ height: 300 }} />
        ) : (
          <EmptyState title="No revenue data" description="Plan revenue will be charted here as tenants subscribe." />
        )}
      </Card>

      <Card title="Recent Invoices">
        <DataTable
          columns={invoiceColumns}
          data={data?.recent_invoices ?? []}
          rowKey={(r) => r.id}
          emptyTitle="No recent invoices"
          emptyDescription="Invoices will appear here once generated."
        />
      </Card>
    </div>
  );
}
