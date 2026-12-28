import { useState, useEffect, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { adminApi } from '@/shared/utils/api';
import type { AdminDashboardStats, AdminDashboardMetrics } from '@/admin/types';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { DateRangeFilter, type DateRange } from '@/shared/components/ui/DateRangeFilter';
import { formatCurrency, formatNumber, formatCompact } from '@/shared/utils/formatters';

function defaultRange(): DateRange {
  const d = new Date();
  d.setDate(d.getDate() - 29);
  const to = new Date();
  const ymd = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  return { from: ymd(d), to: ymd(to) };
}

export default function Dashboard() {
  const [range, setRange] = useState<DateRange>(defaultRange);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(() => {
    const params = { from: range.from, to: range.to };
    adminApi
      .get<AdminDashboardStats>('/dashboard/stats', { params })
      .then((res) => setStats(res.data))
      .catch(() => setStats(null));
    adminApi
      .get<AdminDashboardMetrics>('/dashboard/metrics', { params })
      .then((res) => setMetrics(res.data))
      .catch(() => setMetrics(null));
  }, [range]);

  useEffect(() => {
    setLoading(true);
    fetchAll();
    setLoading(false);
  }, [fetchAll]);

  const daily: AdminDashboardMetrics['daily_messages'] = metrics?.daily_messages ?? [];
  const distribution: AdminDashboardMetrics['plan_distribution'] = metrics?.plan_distribution ?? [];

  const barOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Inbound', 'Outbound'], textStyle: { color: '#94a3b8' } },
    grid: { left: 40, right: 20, top: 40, bottom: 40 },
    xAxis: {
      type: 'category',
      data: daily.map((d: any) => d.date),
      axisLabel: { color: '#94a3b8' },
      axisLine: { lineStyle: { color: '#334155' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#94a3b8' },
      splitLine: { lineStyle: { color: '#1e293b' } },
    },
    color: ['#ef4444', '#3b82f6'],
    series: [
      { name: 'Inbound', type: 'bar', stack: 'total', data: daily.map((d: any) => d.inbound) },
      { name: 'Outbound', type: 'bar', stack: 'total', data: daily.map((d: any) => d.outbound) },
    ],
  };

  const pieOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: '#94a3b8' } },
    color: ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'],
    series: [
      {
        name: 'Plan Distribution',
        type: 'pie',
        radius: ['40%', '70%'],
        data: distribution.map((d: any) => ({ name: d.name, value: d.tenants })),
      },
    ],
  };

  if (loading && !stats) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-100">Dashboard</h1>
        <DateRangeFilter value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatsCard
          label="MRR"
          value={stats ? formatCurrency(stats.mrr) : '—'}
          color="red"
        />
        <StatsCard
          label="Active Tenants"
          value={stats ? formatNumber(stats.active_tenants) : '—'}
          color="red"
        />
        <StatsCard
          label="Messages (Range)"
          value={stats ? formatCompact(stats.messages_in_range ?? stats.messages_today) : '—'}
          color="red"
        />
        <StatsCard
          label="Signups (Range)"
          value={stats ? formatNumber(stats.signups_in_range ?? stats.new_signups_month) : '—'}
          color="red"
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatsCard
          label="Total Users"
          value={stats ? formatNumber(stats.total_users) : '—'}
          color="red"
        />
        <StatsCard
          label="Total Tenants"
          value={stats ? formatNumber(stats.total_tenants) : '—'}
          color="red"
        />
        <StatsCard
          label="Platform Cost (Month)"
          value={stats ? formatCurrency(stats.total_platform_cost_month) : '—'}
          color="red"
        />
        <StatsCard
          label="Campaigns (Range)"
          value={stats ? formatNumber(stats.campaigns_in_range ?? stats.campaigns_month) : '—'}
          color="red"
        />
      </div>

      {/* WhatsApp Profile Changes & Branding Revenue Banner */}
      <div className="bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/60 border border-blue-900/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center text-xl shrink-0">
            🖼️
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span>WhatsApp Profile Changes & Branding</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Tracking Active
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Monitor members updating profile pictures & display names, ₹40 update fees, and auto-dispatched PDF payment receipts.
            </p>
          </div>
        </div>

        <NavLink
          to="/admin/billing/profile-changes"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto shrink-0"
        >
          <span>View Profile Changes & Receipts</span>
          <span>→</span>
        </NavLink>
      </div>

      {!stats && !loading && (
        <Card>
          <EmptyState
            title="No dashboard data"
            description="Could not load statistics. The server may be unavailable."
          />
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Daily Messages"
          subtitle={`Inbound vs outbound · ${range.from} to ${range.to}`}
          className="lg:col-span-2"
        >
          {daily.length ? (
            <ReactECharts option={barOption} style={{ height: 320 }} />
          ) : (
            <EmptyState title="No message data" />
          )}
        </Card>
        <Card title="Plan Distribution" subtitle="Tenants per plan">
          {distribution.length ? (
            <ReactECharts option={pieOption} style={{ height: 320 }} />
          ) : (
            <EmptyState title="No plan data" />
          )}
        </Card>
      </div>
    </div>
  );
}
