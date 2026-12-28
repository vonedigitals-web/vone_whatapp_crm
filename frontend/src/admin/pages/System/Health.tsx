import { useState, useEffect } from 'react';
import { adminApi } from '@/shared/utils/api';
import type { PlatformHealth } from '@/admin/types';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatNumber, formatDateTime } from '@/shared/utils/formatters';

export default function Health() {
  const [health, setHealth] = useState<PlatformHealth | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = () => {
    setLoading(true);
    adminApi
      .get<{
        data: {
          latest_metric: PlatformHealth | null;
          queue_depths: { whatsapp: number; campaigns: number; ai: number };
          integrations: Record<string, { status: string; latency_ms?: number }>;
          collected_at: string;
        };
      }>('/system/health')
      .then((res) => {
        const d = res.data?.data;
        if (d?.latest_metric) {
          const m = d.latest_metric;
          setHealth({
            ...m,
            queue_depth_inbound: d.queue_depths?.whatsapp ?? m.queue_depth_inbound ?? 0,
            queue_depth_campaign: d.queue_depths?.campaigns ?? m.queue_depth_campaign ?? 0,
            queue_depth_ai: d.queue_depths?.ai ?? m.queue_depth_ai ?? 0,
            queue_depth_failed: m.queue_depth_failed ?? 0,
            recorded_at: d.collected_at ?? m.recorded_at ?? '',
          });
        } else {
          setHealth(null);
        }
      })
      .catch(() => setHealth(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const statusBadge = (value: number | null, warn: number, crit: number) => {
    if (value === null || value === undefined) return <Badge>—</Badge>;
    if (value >= crit) return <Badge color="failed">Critical</Badge>;
    if (value >= warn) return <Badge color="trial">Warning</Badge>;
    return <Badge color="active">Good</Badge>;
  };

  const metricCards = [
    { label: 'CPU Usage', value: health?.cpu_usage, suffix: '%' },
    { label: 'RAM Usage', value: health?.ram_usage, suffix: '%' },
    { label: 'Disk Usage', value: health?.disk_usage, suffix: '%' },
    { label: 'Meta API Latency', value: health?.meta_api_latency_ms, suffix: 'ms' },
    { label: 'OpenAI API Latency', value: health?.openai_api_latency_ms, suffix: 'ms' },
  ];

  const queues = [
    { label: 'Inbound', value: health?.queue_depth_inbound ?? 0 },
    { label: 'Campaign', value: health?.queue_depth_campaign ?? 0 },
    { label: 'AI', value: health?.queue_depth_ai ?? 0 },
    { label: 'Failed', value: health?.queue_depth_failed ?? 0 },
  ];

  if (loading && !health) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">System Health</h1>
        <Button onClick={fetchHealth} loading={loading}>
          Refresh
        </Button>
      </div>

      {!health && !loading ? (
        <Card>
          <EmptyState title="Health data unavailable" description="Could not reach the system health endpoint." />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {metricCards.map((m) => (
              <Card key={m.label} className="flex flex-col items-center text-center">
                <div className="text-xs uppercase tracking-wide text-slate-400">{m.label}</div>
                <div className="mt-2 text-2xl font-bold text-slate-100">
                  {m.value === null || m.value === undefined ? '—' : `${formatNumber(m.value)}${m.suffix}`}
                </div>
                <div className="mt-2">{statusBadge(m.value ?? null, 70, 90)}</div>
              </Card>
            ))}
          </div>

          <Card title="Queue Depth">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {queues.map((q) => (
                <div key={q.label} className="rounded-md bg-slate-950 border border-slate-800 p-4 text-center">
                  <div className="text-xs uppercase tracking-wide text-slate-400">{q.label}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">{formatNumber(q.value)}</div>
                  {q.label === 'Failed' && q.value > 0 && (
                    <div className="mt-1"><Badge color="failed">Attention needed</Badge></div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs text-slate-500">
              Recorded at {formatDateTime(health?.recorded_at)}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
