import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { StatsCard } from '@/shared/components/ui/StatsCard';
import { formatCurrency, formatNumber, timeAgo } from '@/shared/utils/formatters';

interface ProfileChangeRecord {
  id: number;
  tenant_id: number;
  tenant_name: string;
  tenant_email: string;
  recipient_email: string;
  email_sent: boolean;
  phone_number_id: string;
  display_name: string;
  profile_picture_url: string | null;
  amount: number;
  currency: string;
  payment_id: string;
  payment_status: string;
  meta_status: string;
  is_free: boolean;
  created_at: string;
  invoice_id?: number;
  invoice_number?: string;
  receipt_download_url?: string;
}

interface ProfileChangesResponse {
  stats: {
    total_changes: number;
    unique_members: number;
    paid_changes: number;
    free_changes: number;
    total_revenue: number;
    emails_sent: number;
  };
  data: ProfileChangeRecord[];
  total: number;
  current_page: number;
  last_page: number;
}

export default function ProfileChanges() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProfileChangesResponse | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ id: number; text: string; success: boolean } | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get<ProfileChangesResponse>('/profile-changes', {
        params: { search, page, per_page: 20 },
      });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchRecords();
  };

  const handleDownloadReceipt = async (record: ProfileChangeRecord) => {
    setDownloadingId(record.id);
    setStatusNotice(null);
    try {
      const res = await adminApi.get(`/profile-changes/${record.id}/receipt`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Receipt-${record.invoice_number || record.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setStatusNotice({
        id: record.id,
        text: err.response?.data?.message || 'Failed to download receipt PDF.',
        success: false,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleResendReceipt = async (record: ProfileChangeRecord) => {
    setResendingId(record.id);
    setStatusNotice(null);
    try {
      const targetEmail = record.recipient_email || record.tenant_email;
      const res = await adminApi.post(`/profile-changes/${record.id}/resend-receipt`, {
        email: targetEmail,
      });

      setStatusNotice({
        id: record.id,
        text: res.data?.message || `Receipt PDF sent to ${targetEmail}`,
        success: true,
      });
      await fetchRecords();
    } catch (err: any) {
      setStatusNotice({
        id: record.id,
        text: err.response?.data?.message || 'Failed to dispatch email receipt.',
        success: false,
      });
    } finally {
      setResendingId(null);
    }
  };

  const stats = data?.stats;
  const records = data?.data ?? [];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              🖼️
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                WhatsApp Profile Changes & Receipts
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Track how many members changed their profile, fee payments (₹40), PDF receipts & email dispatches.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchRecords()}
            disabled={loading}
            className="text-xs h-9 px-3.5 border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            🔄 Refresh Log
          </Button>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatsCard
          label="Total Profile Changes"
          value={formatNumber(stats?.total_changes ?? 0)}
          color="blue"
        />
        <StatsCard
          label="Unique Members"
          value={formatNumber(stats?.unique_members ?? 0)}
          color="purple"
        />
        <StatsCard
          label="Paid Updates (₹40)"
          value={formatNumber(stats?.paid_changes ?? 0)}
          color="green"
        />
        <StatsCard
          label="Branding Revenue"
          value={formatCurrency(stats?.total_revenue ?? 0, 'INR')}
          color="amber"
        />
        <StatsCard
          label="PDF Receipts Emailed"
          value={formatNumber(stats?.emails_sent ?? 0)}
          color="red"
        />
      </div>

      {/* Global Notice if email was resent */}
      {statusNotice && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between transition-all ${
            statusNotice.success
              ? 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
              : 'bg-rose-950/80 border-rose-800 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <span>{statusNotice.success ? '✅' : '⚠️'}</span>
            <span>{statusNotice.text}</span>
          </div>
          <button
            onClick={() => setStatusNotice(null)}
            className="text-slate-400 hover:text-white text-sm px-1.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search Bar */}
      <Card className="p-4 border-slate-800 bg-slate-900/90 shadow-sm">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by member/business name, email, display name, payment ID..."
            className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
          <Button type="submit" variant="primary" size="sm" className="text-xs px-4">
            Search
          </Button>
          {search && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              className="text-xs border-slate-700 bg-slate-800"
            >
              Clear
            </Button>
          )}
        </form>
      </Card>

      {/* Main Table */}
      <Card className="border-slate-800 bg-slate-900/95 overflow-hidden shadow-lg">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-xs">
            No profile changes found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Profile Image</th>
                  <th className="py-3 px-4">Member / Business</th>
                  <th className="py-3 px-4">Display Name</th>
                  <th className="py-3 px-4">Fee & Type</th>
                  <th className="py-3 px-4">Payment ID</th>
                  <th className="py-3 px-4">Receipt Email Status</th>
                  <th className="py-3 px-4">Meta Status</th>
                  <th className="py-3 px-4">Updated At</th>
                  <th className="py-3 px-4 text-right">PDF & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {records.map((r) => {
                  const initial = (r.display_name || r.tenant_name || 'V').trim().charAt(0).toUpperCase();

                  return (
                    <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                      {/* Avatar Thumbnail */}
                      <td className="py-3 px-4">
                        {r.profile_picture_url ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(r.profile_picture_url)}
                            title="Click to view full image"
                            className="relative group block"
                          >
                            <img
                              src={r.profile_picture_url}
                              alt="Profile"
                              className="w-10 h-10 rounded-full object-cover border border-slate-700 shadow-sm group-hover:ring-2 group-hover:ring-blue-500 transition-all"
                            />
                            <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] text-white font-bold transition-opacity">
                              🔍
                            </span>
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs border border-blue-200">
                            {initial}
                          </div>
                        )}
                      </td>

                      {/* Member / Tenant */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-white text-xs">{r.tenant_name}</div>
                        <div className="text-[11px] text-slate-400">{r.tenant_email}</div>
                        <div className="text-[10px] text-slate-500 font-mono">Tenant #{r.tenant_id}</div>
                      </td>

                      {/* Display Name */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-100">{r.display_name || '—'}</div>
                        {r.phone_number_id && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            ID: {r.phone_number_id}
                          </div>
                        )}
                      </td>

                      {/* Fee & Type */}
                      <td className="py-3 px-4">
                        {r.is_free ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-950 text-emerald-300 border border-emerald-800">
                            1st Free
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-950 text-blue-300 border border-blue-800">
                            ₹40.00 Paid
                          </span>
                        )}
                      </td>

                      {/* Payment ID */}
                      <td className="py-3 px-4 text-[11px] font-mono text-slate-300">
                        {r.payment_id || '—'}
                      </td>

                      {/* Email Status */}
                      <td className="py-3 px-4">
                        {r.email_sent ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                            <span>✓ Emailed</span>
                            <span className="text-[9px] text-emerald-400/80 font-normal">
                              ({r.recipient_email})
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                            <span>✉️ {r.recipient_email ? 'Not sent' : 'No email'}</span>
                          </span>
                        )}
                      </td>

                      {/* Meta Status */}
                      <td className="py-3 px-4">
                        <Badge
                          color={
                            r.meta_status === 'pending_meta_review'
                              ? 'amber'
                              : r.meta_status === 'applied'
                              ? 'green'
                              : 'blue'
                          }
                        >
                          {r.meta_status === 'pending_meta_review'
                            ? '⏳ Review Pending'
                            : '✓ Applied'}
                        </Badge>
                      </td>

                      {/* Updated At */}
                      <td className="py-3 px-4 text-[11px] text-slate-400 whitespace-nowrap">
                        {timeAgo(r.created_at)}
                      </td>

                      {/* Actions: Download PDF & Resend Email */}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(r)}
                            disabled={downloadingId === r.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 hover:border-sky-500 shadow-sm transition-all disabled:opacity-50"
                            title="Download official PDF payment receipt"
                          >
                            <span>{downloadingId === r.id ? '⏳' : '📄'}</span>
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleResendReceipt(r)}
                            disabled={resendingId === r.id}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 shadow-sm transition-all disabled:opacity-50"
                            title={`Resend PDF receipt to ${r.recipient_email || r.tenant_email}`}
                          >
                            <span>{resendingId === r.id ? '⏳' : '✉️'}</span>
                            <span className="hidden sm:inline">Resend</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative bg-slate-900 border border-slate-800 rounded-2xl p-4 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <h3 className="font-bold text-white text-sm">Profile Picture Preview</h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="text-slate-400 hover:text-white text-base"
              >
                ✕
              </button>
            </div>
            <div className="flex justify-center bg-slate-950 rounded-xl p-4 border border-slate-800">
              <img
                src={previewImage}
                alt="Profile Preview"
                className="max-h-80 w-auto rounded-xl object-contain shadow-md"
              />
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewImage(null)}
                className="text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
