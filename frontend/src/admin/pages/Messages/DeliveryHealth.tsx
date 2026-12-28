import { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { adminApi } from '@/shared/utils/api';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatCompact, formatCurrency } from '@/shared/utils/formatters';

interface DeliveryHealth {
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  pending: number;
  total: number;
  total_cost: number;
  delivery_rate: number;
  by_tenant: { id: number; business_name: string; today_total: number; today_delivered: number }[];
}

export default function DeliveryHealth() {
  const [data, setData] = useState<DeliveryHealth | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .get<{ data: { overall: Omit<DeliveryHealth, 'by_tenant'>; by_tenant: DeliveryHealth['by_tenant'] } }>('/messages/health')
      .then((res) => {
        const health = res.data?.data;
        if (health?.overall) {
          setData({
            ...health.overall,
            total: health.overall.total ?? 0,
            delivered: health.overall.delivered ?? 0,
            read: health.overall.read ?? 0,
            failed: health.overall.failed ?? 0,
            sent: health.overall.sent ?? 0,
            pending: health.overall.pending ?? 0,
            total_cost: health.overall.total_cost ?? 0,
            delivery_rate: health.overall.delivery_rate ?? 0,
            by_tenant: health.by_tenant ?? [],
          });
        } else {
          setData(null);
        }
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading && !data) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const reasonsOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: '#94a3b8' } },
    color: ['#10b981', '#f59e0b', '#dc2626', '#ef4444', '#64748b'],
    series: [
      {
        name: 'Message Status',
        type: 'pie',
        radius: ['40%', '70%'],
        data: data
          ? [
              { name: 'Delivered', value: data.delivered },
              { name: 'Read', value: data.read },
              { name: 'Sent', value: data.sent },
              { name: 'Failed', value: data.failed },
              { name: 'Pending', value: data.pending },
            ].filter((d) => d.value > 0)
          : [],
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatsCard label="Total Messages" value={data ? formatCompact(data.total) : '—'} color="red" />
        <StatsCard label="Delivered" value={data ? `${formatCompact(data.delivered)} (${data.delivery_rate}%)` : '—'} color="green" />
        <StatsCard label="Read" value={data ? formatCompact(data.read) : '—'} color="amber" />
        <StatsCard label="Failed" value={data ? formatCompact(data.failed) : '—'} color="red" />
        <StatsCard label="Today Cost" value={data ? `${formatCurrency(data.total_cost)}` : '—'} color="amber" />
      </div>

      <Card title="Message Status Distribution" subtitle="Breakdown of today's messages">
        {data ? (
          <ReactECharts option={reasonsOption} style={{ height: 320 }} />
        ) : (
          <EmptyState title="No data" description="Unable to load delivery health data." />
        )}
      </Card>

      {data?.by_tenant?.length ? (
        <Card title="Per-Tenant Breakdown">
          <ul className="space-y-2">
            {data.by_tenant.map((t) => (
              <li key={t.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-md bg-slate-950 border border-slate-800 px-4 py-2 text-sm">
                <span className="text-slate-200 min-w-0 truncate">{t.business_name}</span>
                <span className="font-medium text-slate-400"><strong className="text-slate-100">{formatCompact(t.today_delivered)}</strong>/{formatCompact(t.today_total)} delivered</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
