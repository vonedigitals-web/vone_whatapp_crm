import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import type { Template } from '@/shared/types';
import type { DataTableColumn } from '@/shared/components/ui/DataTable';

const PAGE_SIZE = 25;

export default function Templates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncNotification, setSyncNotification] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [copiedName, setCopiedName] = useState<string | null>(null);

  // Status helper: both 'approved' and 'active' from Meta mean approved!
  const isApproved = useCallback((t: Template) => {
    const s = (t.status || t.meta_status || '').toLowerCase();
    return s === 'approved' || s === 'active' || s === 'reinstated';
  }, []);

  const isRejected = useCallback((t: Template) => {
    const s = (t.status || t.meta_status || '').toLowerCase();
    return s === 'rejected' || s === 'failed';
  }, []);

  // Filters state - default to 'all'
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const fetchTemplates = useCallback(() => {
    setLoading(true);
    tenantWebApi
      .get('/templates', { params: { per_page: 100 } })
      .then((res) => {
        const raw = res.data;
        const list: Template[] = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
        setTemplates(list);
      })
      .catch(() => {
        setTemplates([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  // Robust in-memory filtering: when "all" is chosen, show ALL templates!
  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      // Category filter: "all" shows every category
      if (filterCategory !== 'all') {
        const cat = (t.category || '').toLowerCase();
        if (cat !== filterCategory.toLowerCase()) {
          return false;
        }
      }

      // Status filter
      if (filterStatus !== 'all') {
        const approved = isApproved(t);
        const rejected = isRejected(t);
        if (filterStatus === 'approved' && !approved) {
          return false;
        }
        if (filterStatus === 'pending' && (approved || rejected)) {
          return false;
        }
        if (filterStatus === 'rejected' && !rejected) {
          return false;
        }
      }

      // Text search
      if (search.trim()) {
        const q = search.toLowerCase();
        const nameMatch = (t.name || '').toLowerCase().includes(q);
        const bodyMatch = (t.body_text || '').toLowerCase().includes(q);
        const headerMatch = (t.header_content || '').toLowerCase().includes(q);
        if (!nameMatch && !bodyMatch && !headerMatch) {
          return false;
        }
      }

      return true;
    });
  }, [templates, filterCategory, filterStatus, search, isApproved, isRejected]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterCategory, filterStatus, search]);

  // Client-side pagination over filtered templates
  const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / PAGE_SIZE));
  const paginatedTemplates = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTemplates.slice(start, start + PAGE_SIZE);
  }, [filteredTemplates, currentPage]);

  // Global KPI Counts from all live templates
  const totalCount = templates.length;
  const approvedCount = templates.filter(isApproved).length;
  const marketingCount = templates.filter((t) => (t.category || '').toLowerCase() === 'marketing').length;
  const utilityCount = templates.filter((t) => (t.category || '').toLowerCase() === 'utility').length;

  const handleSubmitToMeta = async (t: Template) => {
    setSubmittingId(t.id);
    try {
      await tenantWebApi.post(`/templates/${t.id}/submit`);
      setSyncNotification(`Template "${t.name}" submitted to Meta for review.`);
      setTimeout(() => setSyncNotification(null), 4000);
      fetchTemplates();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit template to Meta');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSyncStatus = async (t: Template) => {
    setSyncingId(t.id);
    try {
      const res = await tenantWebApi.get(`/templates/${t.id}/sync-status`);
      const statusResult = res.data?.data?.status || res.data?.data?.meta_status || 'synced';
      setSyncNotification(`Template "${t.name}" status: ${statusResult.toUpperCase()}`);
      setTimeout(() => setSyncNotification(null), 4500);
      fetchTemplates();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to sync status from Meta. Verify Meta account connection.');
    } finally {
      setSyncingId(null);
    }
  };

  const handleSyncAllFromMeta = async () => {
    setSyncingAll(true);
    setSyncError(null);
    try {
      const res = await tenantWebApi.post('/templates/sync-meta');
      setSyncNotification(res.data?.message || 'All templates successfully synced from Meta!');
      setTimeout(() => setSyncNotification(null), 5000);
      fetchTemplates();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to sync templates from Meta.';
      setSyncError(msg);
    } finally {
      setSyncingAll(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedName(text);
    setTimeout(() => setCopiedName(null), 2000);
  };

  const statusColor = (s: string) => {
    const lower = (s || '').toLowerCase();
    if (lower === 'approved' || lower === 'active' || lower === 'reinstated') return 'green';
    if (lower === 'rejected' || lower === 'failed') return 'red';
    return 'amber';
  };

  const categoryColor = (c: string) => {
    const lower = (c || '').toLowerCase();
    if (lower === 'marketing') return 'purple';
    if (lower === 'authentication') return 'blue';
    return 'green';
  };

  const columns: DataTableColumn<Template>[] = [
    {
      key: 'name',
      label: 'Template Name',
      render: (t) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-100 font-mono text-sm">{t.name}</span>
            <button
              onClick={() => copyToClipboard(t.name)}
              className="text-slate-400 hover:text-slate-200 transition"
              title="Copy Template Name"
            >
              {copiedName === t.name ? (
                <span className="text-xs text-red-400 font-sans font-medium">Copied!</span>
              ) : (
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              )}
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="uppercase font-medium bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 font-mono text-[11px] border border-slate-700">{t.language}</span>
            {t.meta_template_id && (
              <span className="font-mono text-slate-500">ID: {t.meta_template_id}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (t) => <Badge color={categoryColor(t.category)}>{t.category}</Badge>,
    },
    {
      key: 'status',
      label: 'Meta Status',
      render: (t) => {
        const approved = isApproved(t);
        const rawStatus = (t.status || t.meta_status || 'PENDING').toUpperCase();
        const displayStatus = approved ? 'APPROVED' : (rawStatus === 'PENDING' || rawStatus === 'IN_REVIEW' ? 'IN REVIEW' : rawStatus);
        return (
          <div className="flex items-center gap-1.5">
            <Badge color={statusColor(t.status || t.meta_status || 'pending')}>
              {displayStatus}
            </Badge>
            {approved && (
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" title="Verified & Active on Meta">
                <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'body_text',
      label: 'Content Preview',
      render: (t) => {
        const headerType = String(t.header_type || '').toLowerCase();
        return (
          <div className="max-w-md space-y-1.5">
            {t.header_content && headerType === 'image' && (
              <div className="overflow-hidden rounded-md border border-slate-700 bg-slate-900/60 max-w-xs">
                <img
                  src={t.header_content}
                  alt="Template Header"
                  className="h-20 w-full object-cover transition duration-200 hover:scale-105"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.style.display = 'none';
                    if (target.parentElement) {
                      const fallback = document.createElement('div');
                      fallback.className = 'flex items-center gap-2 p-2 bg-slate-900 text-slate-400 text-xs';
                      fallback.innerHTML = '<span>🖼️</span><span class="font-medium text-slate-300">Image Header</span>';
                      target.parentElement.appendChild(fallback);
                    }
                  }}
                />
              </div>
            )}
            {t.header_content && headerType === 'video' && (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-300">
                <span>🎬</span>
                <span className="font-medium">Video Header</span>
              </div>
            )}
            {t.header_content && headerType === 'document' && (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-amber-300">
                <span>📄</span>
                <span className="font-medium">Document Header</span>
              </div>
            )}
            {t.header_content && headerType === 'text' && (
              <div className="text-xs font-bold text-slate-200 line-clamp-1">
                {t.header_content}
              </div>
            )}
            <div className="line-clamp-2 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
              {t.body_text}
            </div>
            {t.footer_text && (
              <div className="text-[11px] text-slate-400 italic line-clamp-1">
                {t.footer_text}
              </div>
            )}
            {t.buttons && t.buttons.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {t.buttons.map((btn, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300 font-medium"
                  >
                    🔘 {btn.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (t) => {
        const approved = isApproved(t);
        return (
          <div className="flex items-center gap-1.5">
            {approved && (
              <Link to={`/broadcast/new?template_id=${t.id}`}>
                <Button variant="outline" size="sm" className="text-emerald-400 border-emerald-600/50 hover:bg-emerald-950/40">
                  Broadcast
                </Button>
              </Link>
            )}
            <Link to={`/templates/${t.id}/edit`}>
              <Button variant="outline" size="sm">Edit</Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              loading={syncingId === t.id}
              onClick={() => handleSyncStatus(t)}
              title="Fetch latest approval status from Meta"
            >
              🔄 Sync
            </Button>
            {!approved && (
              <Button
                variant="primary"
                size="sm"
                loading={submittingId === t.id}
                onClick={() => handleSubmitToMeta(t)}
              >
                Submit
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (confirm(`Delete template "${t.name}"?`)) {
                  try {
                    await tenantWebApi.delete(`/templates/${t.id}`);
                    fetchTemplates();
                  } catch (err: any) {
                    alert(err.response?.data?.message || 'Failed to delete template');
                  }
                }
              }}
            >
              Delete
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <FeaturePaywall
      featureName="Meta Template Manager"
      featureIcon="📝"
      featureDescription="Manage and sync approved WhatsApp Cloud API message templates for marketing broadcasts, OTP authentication, and automated transaction updates."
    >
      <div className="w-full space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white">Message Templates</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/60 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-800/80">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Meta Synced
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time WhatsApp Cloud API approved templates for broadcasts & automated messaging
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={syncingAll}
              onClick={handleSyncAllFromMeta}
              className="border-emerald-600/50 text-emerald-400 hover:bg-emerald-950/40"
              title="Sync all templates and status directly from Meta"
            >
              🔄 Sync from Meta
            </Button>
            <Link to="/templates/new">
              <Button id="btn-create-template" size="sm" className="shadow-sm shadow-red-600/30">+ New Template</Button>
            </Link>
          </div>
        </div>

        {/* Sync Notification Banner */}
        {syncNotification && (
          <div className="flex items-center justify-between bg-emerald-950/80 border border-emerald-700/80 text-emerald-200 px-4 py-2.5 rounded-xl text-xs shadow-sm animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{syncNotification}</span>
            </div>
            <button
              onClick={() => setSyncNotification(null)}
              className="text-emerald-400 hover:text-emerald-200 text-sm font-bold ml-4"
            >
              ×
            </button>
          </div>
        )}

        {/* Sync Error Banner */}
        {syncError && (
          <div className="flex items-start justify-between bg-amber-950/90 border border-amber-600/80 text-amber-200 px-4 py-3 rounded-xl text-xs shadow-sm animate-fade-in">
            <div className="flex items-start gap-2.5">
              <span className="text-base leading-none">⚠️</span>
              <div className="space-y-1">
                <strong className="font-semibold block text-amber-100">Meta Cloud API Sync Alert</strong>
                <p className="text-amber-200/90 leading-relaxed font-mono text-[11px] bg-amber-950/60 p-2 rounded border border-amber-800/60">
                  {syncError}
                </p>
                <div className="text-[11px] text-amber-300/80 space-y-1.5 pt-1">
                  <p className="font-semibold text-amber-200">
                    💡 Troubleshooting &amp; Fix Steps:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-amber-200/90 ml-1">
                    <li>
                      <strong>Asset Permission:</strong> In Meta Business Settings &gt; Users &gt; System users, select your system user, click <em>Assign Assets</em> &gt; <em>WhatsApp accounts</em>, select your account, toggle <em>Full control</em> ON, and save.
                    </li>
                    <li>
                      <strong>Data Use Checkup / App Alerts:</strong> Open <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" className="underline text-amber-300 hover:text-white">Meta for Developers</a>. If a banner asks for <em>Data Use Checkup</em> or App Review compliance, complete it to unblock the API.
                    </li>
                    <li>
                      <strong>WABA Quality &amp; Payment:</strong> Check <a href="https://business.facebook.com/wa/manage/home" target="_blank" rel="noreferrer" className="underline text-amber-300 hover:text-white">WhatsApp Manager &gt; Account Quality</a> to ensure the account has no restrictions or failed payment method.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
            <button
              onClick={() => setSyncError(null)}
              className="text-amber-400 hover:text-amber-200 text-sm font-bold ml-4"
            >
              ×
            </button>
          </div>
        )}

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-sm">
            <span className="text-xs text-slate-400 block">Total Templates</span>
            <span className="text-xl font-bold text-white">{totalCount}</span>
          </div>
          <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3.5 shadow-sm">
            <span className="text-xs text-emerald-400 block font-medium">Meta Approved</span>
            <span className="text-xl font-bold text-emerald-400">{approvedCount}</span>
          </div>
          <div className="rounded-xl border border-red-800/60 bg-red-950/30 p-3.5 shadow-sm">
            <span className="text-xs text-red-400 block font-medium">Marketing</span>
            <span className="text-xl font-bold text-red-400">{marketingCount}</span>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3.5 shadow-sm">
            <span className="text-xs text-slate-400 block font-medium">Utility</span>
            <span className="text-xl font-bold text-slate-200">{utilityCount}</span>
          </div>
        </div>

        {/* Search & Filter Toolbar with clear updated labels */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900/90 p-3 rounded-xl border border-slate-800 shadow-sm">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search templates by name or content..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500"
            />
            <svg className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            {/* Category Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-medium text-slate-400">Category:</label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="text-xs rounded-lg border border-slate-700 py-1.5 px-2.5 bg-slate-950 text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 cursor-pointer"
              >
                <option value="all">📁 All Categories (Show All)</option>
                <option value="marketing">📢 Marketing</option>
                <option value="utility">⚙️ Utility</option>
                <option value="authentication">🔐 Authentication</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-medium text-slate-400">Status:</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="text-xs rounded-lg border border-slate-700 py-1.5 px-2.5 bg-slate-950 text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 cursor-pointer"
              >
                <option value="all">🔘 All Statuses (Show All)</option>
                <option value="approved">✅ Approved by Meta</option>
                <option value="pending">⏳ In Review</option>
                <option value="rejected">❌ Rejected</option>
              </select>
            </div>
          </div>
        </div>

        {/* Filter Info / Results Banner */}
        {(filterCategory !== 'all' || filterStatus !== 'all' || search.trim()) && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-slate-300 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg">
            <span>
              Showing <strong>{filteredTemplates.length}</strong> of <strong>{totalCount}</strong> templates
            </span>
            <button
              onClick={() => {
                setFilterCategory('all');
                setFilterStatus('all');
                setSearch('');
              }}
              className="text-red-400 hover:text-red-300 font-semibold underline"
            >
              Reset all filters
            </button>
          </div>
        )}

        {/* Templates Table */}
        <DataTable
          columns={columns}
          data={paginatedTemplates}
          rowKey={(t) => t.id}
          loading={loading}
          emptyTitle="No templates found"
          emptyDescription={
            filterCategory !== 'all' || filterStatus !== 'all' || search.trim()
              ? 'No templates match your current filter criteria. Click "Reset all filters" above.'
              : 'Create your first WhatsApp template to automatically submit to Meta for approval.'
          }
        />

        {totalPages > 1 && (
          <Pagination page={currentPage} lastPage={totalPages} onPageChange={setCurrentPage} />
        )}
      </div>
    </FeaturePaywall>
  );
}
