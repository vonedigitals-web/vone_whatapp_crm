import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Card } from '@/shared/components/ui/Card';
import { formatNumber, formatDateTime } from '@/shared/utils/formatters';
import { STATUS_COLORS } from '@/shared/utils/constants';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import type { Campaign, PaginatedResponse } from '@/shared/types';
import type { DataTableColumn } from '@/shared/components/ui/DataTable';

export default function Broadcast() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCampaigns = () => {
    setLoading(true);
    tenantWebApi
      .get<PaginatedResponse<Campaign>>('/campaigns', { params: { page, per_page: 50 } })
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        setCampaigns(list);
        setLastPage(raw?.meta?.last_page || 1);
      })
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false));
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tenantWebApi.delete(`/campaigns/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchCampaigns();
    } catch {
      // ignore
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, [page]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      const matchesStatus = selectedStatus === 'all' || (c.status || '').toLowerCase() === selectedStatus;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.template?.name || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [campaigns, selectedStatus, searchQuery]);

  // Metric stats calculated from campaigns
  const totalAudience = useMemo(() => campaigns.reduce((acc, c) => acc + (c.total_contacts || (c as any).total_recipients || 0), 0), [campaigns]);
  const totalSent = useMemo(() => campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0), [campaigns]);
  const totalDelivered = useMemo(() => campaigns.reduce((acc, c) => acc + (c.delivered_count || 0), 0), [campaigns]);
  const deliveryRate = totalSent > 0 ? Math.round((totalDelivered / totalSent) * 100) : 0;

  const statusColor = (s: string): string => {
    if (STATUS_COLORS[s]) return s;
    if (s === 'completed') return 'green';
    if (s === 'sending') return 'blue';
    if (s === 'scheduled') return 'purple';
    if (s === 'draft') return 'yellow';
    if (s === 'failed' || s === 'cancelled') return 'red';
    return 'gray';
  };

  const columns: DataTableColumn<Campaign>[] = [
    {
      key: 'name',
      label: 'Campaign Name & Info',
      render: (c) => (
        <div className="space-y-0.5">
          <Link to={`/broadcast/${c.id}`} className="font-semibold text-blue-600 hover:underline block text-sm">
            {c.name}
          </Link>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Created {formatDateTime(c.created_at)}</span>
            {c.template && (
              <span className="font-mono text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded text-[11px]">
                📝 {c.template.name}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (c) => (
        <Badge color={statusColor(c.status)}>
          {c.status ? c.status.toUpperCase() : 'DRAFT'}
        </Badge>
      ),
    },
    {
      key: 'total_contacts',
      label: 'Audience',
      render: (c) => (
        <div className="text-sm font-medium text-gray-800">
          👥 {formatNumber((c.total_contacts || (c as any).total_recipients || 0))} contacts
        </div>
      ),
    },
    {
      key: 'sent_count',
      label: 'Delivery Progress',
      render: (c) => {
        const total = (c.total_contacts || (c as any).total_recipients || 1);
        const sent = c.sent_count || 0;
        const pct = Math.min(100, Math.round((sent / total) * 100));
        return (
          <div className="space-y-1 w-36">
            <div className="flex justify-between text-xs text-gray-600">
              <span>{sent} sent</span>
              <span className="font-medium text-gray-800">{pct}%</span>
            </div>
            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="text-[10px] text-gray-400">
              {c.delivered_count || 0} delivered · {c.read_count || 0} read
            </div>
          </div>
        );
      },
    },
    {
      key: 'scheduled_at',
      label: 'Schedule / Launch',
      render: (c) => (
        <div className="text-xs text-gray-600">
          {c.scheduled_at ? (
            <span>📅 {formatDateTime(c.scheduled_at)}</span>
          ) : (
            <span className="text-gray-400">Immediate</span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link to={`/broadcast/${c.id}`}>
            <Button variant="outline" size="sm">
              View History & Details
            </Button>
          </Link>
          <Button variant="danger" size="sm" onClick={() => setDeleteTarget(c)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <FeaturePaywall
      featureName="Broadcast Campaigns"
      featureIcon="📣"
      featureDescription="Launch bulk WhatsApp broadcasts, schedule marketing campaigns, and monitor real-time delivery and read rates."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Broadcast Campaigns & History</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              View history, delivery analytics, and manage outbound WhatsApp marketing campaigns
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={fetchCampaigns}>
              🔄 Refresh
            </Button>
            <Link to="/broadcast/new">
              <Button size="sm">+ New Campaign</Button>
            </Link>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Campaigns</div>
            <div className="text-2xl font-extrabold text-white mt-1">{formatNumber(campaigns.length)}</div>
          </Card>
          <Card>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Audience</div>
            <div className="text-2xl font-extrabold text-red-400 mt-1">{formatNumber(totalAudience)}</div>
          </Card>
          <Card>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Delivered</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">{formatNumber(totalDelivered)}</div>
          </Card>
          <Card>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Avg. Delivery Rate</div>
            <div className="text-2xl font-extrabold text-red-500 mt-1">{deliveryRate}%</div>
          </Card>
        </div>

        {/* Filters and Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/90 p-3 rounded-xl border border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'draft', 'scheduled', 'running', 'completed', 'failed'].map((st) => (
              <button
                key={st}
                onClick={() => setSelectedStatus(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all capitalize ${
                  selectedStatus === st
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-72 relative">
            <input
              type="text"
              placeholder="Search campaigns or templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-700 py-1.5 pl-8 pr-7 bg-slate-950 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
            <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Campaigns History Table */}
        <DataTable
          columns={columns}
          data={filteredCampaigns}
          rowKey={(c) => c.id}
          loading={loading}
          emptyTitle="No broadcast campaigns found"
          emptyDescription={
            searchQuery || selectedStatus !== 'all'
              ? 'No campaigns match the selected filters. Try clearing your search.'
              : 'You have not created any broadcast campaigns yet. Click "+ New Campaign" to reach your contacts.'
          }
        />

        <Pagination page={page} lastPage={lastPage} onPageChange={setPage} />

        <ConfirmDialog
          open={!!deleteTarget}
          title="Delete Campaign"
          message={`Are you sure you want to delete "${deleteTarget?.name}"? This will remove the campaign and its delivery logs.`}
          confirmText={deleting ? 'Deleting...' : 'Delete'}
          danger={true}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </FeaturePaywall>
  );
}
