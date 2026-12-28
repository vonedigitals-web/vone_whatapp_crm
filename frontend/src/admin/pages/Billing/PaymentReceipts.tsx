import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Pagination } from '@/shared/components/ui/Pagination';
import { ReceiptIcon } from '@/admin/components/icons/BootstrapIcons';

export interface InvoiceItem {
  id: number;
  invoice_number: string;
  tenant_id?: number;
  tenant_name: string;
  tenant_business: string;
  tenant_email: string;
  plan_name: string;
  plan_slug: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
  paid_at: string;
  created_at: string;
  formatted_amount: string;
  formatted_date: string;
}

export default function PaymentReceipts() {
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchInvoices = useCallback(() => {
    setLoading(true);
    adminApi
      .get<{ data: InvoiceItem[]; meta: any }>('/billing/invoices', {
        params: { search: search || undefined, status: statusFilter !== 'all' ? statusFilter : undefined, page },
      })
      .then((res) => {
        setInvoices(res.data.data || []);
        if (res.data.meta) {
          setMeta(res.data.meta);
        }
      })
      .catch((err) => {
        console.error('Failed to load invoices', err);
        setInvoices([]);
      })
      .finally(() => setLoading(false));
  }, [search, statusFilter, page]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  // Auto-dismiss toast
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Download PDF
  const handleDownloadPdf = async (item: InvoiceItem) => {
    try {
      setDownloadingId(item.id);
      const res = await adminApi.get(`/billing/invoices/${item.id}/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Receipt-${item.invoice_number || item.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setNotification({
        type: 'success',
        text: `Receipt #${item.invoice_number} downloaded successfully!`,
      });
    } catch (err: any) {
      // Fallback: direct window open with query token
      const token = localStorage.getItem('admin_token');
      window.open(`/api/admin/billing/invoices/${item.id}/pdf?token=${token}`, '_blank');
    } finally {
      setDownloadingId(null);
    }
  };

  // Re-send Email
  const handleSendEmail = async (item: InvoiceItem) => {
    try {
      setSendingId(item.id);
      const res = await adminApi.post<{ success: boolean; message: string }>(
        `/billing/invoices/${item.id}/send-email`,
        { email: item.tenant_email }
      );
      setNotification({
        type: 'success',
        text: res.data?.message || `Payment receipt PDF sent to ${item.tenant_email}!`,
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: err.response?.data?.message || 'Failed to send receipt email.',
      });
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl border text-sm flex items-center gap-3 transition-all transform translate-y-0 ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-700/60 backdrop-blur'
              : 'bg-rose-950/90 text-rose-200 border-rose-700/60 backdrop-blur'
          }`}
        >
          <span>{notification.type === 'success' ? '✅' : '⚠️'}</span>
          <span>{notification.text}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-auto text-slate-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <ReceiptIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Payment Receipts</h1>
              <p className="text-sm text-slate-400">
                Official transaction receipts, live PDF generation, and customer email dispatch
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchInvoices()}
            className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-sm font-medium transition flex items-center gap-2"
          >
            <svg
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-slate-900/60 p-3 rounded-xl border border-slate-800">
        <div className="relative w-full sm:w-96">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by customer, email, payment ID, or invoice #..."
            className="w-full bg-slate-950/80 border border-slate-800 text-slate-100 placeholder-slate-500 text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
          <svg
            className="w-4 h-4 text-slate-500 absolute left-3 top-2.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {['all', 'paid', 'pending', 'failed'].map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {st === 'paid' ? 'Captured / Paid' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Receipts List matching User's Image */}
      <div className="space-y-2">
        {loading ? (
          <div className="flex justify-center items-center py-24 bg-slate-900/40 rounded-xl border border-slate-800/60">
            <Spinner size="lg" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/40 rounded-xl border border-slate-800 text-slate-400">
            <ReceiptIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-semibold text-slate-300">No payment receipts found</p>
            <p className="text-xs text-slate-500 mt-1">
              When payments are captured via Razorpay, official PDF receipts appear here automatically.
            </p>
          </div>
        ) : (
          invoices.map((item) => (
            <div
              key={item.id}
              className="flex flex-col md:flex-row md:items-center justify-between p-4 bg-slate-900/90 hover:bg-slate-850 border border-slate-800/80 hover:border-slate-700/80 rounded-xl transition shadow-sm gap-4"
            >
              {/* Left Column: Customer & Plan Identifiers */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white font-semibold text-sm sm:text-base tracking-tight">
                    {item.tenant_business || item.tenant_name || 'Razorpay One'}
                  </span>
                  <span className="text-slate-500 font-bold">·</span>
                  <span className="text-slate-400 text-xs sm:text-sm font-normal truncate">
                    {item.tenant_email}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5 font-mono">
                  <span className="text-indigo-400 font-sans font-medium">
                    {item.plan_name || item.plan_slug || 'Pro-monthly'}
                  </span>
                  <span className="text-slate-600 font-sans">···</span>
                  <span className="text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">
                    {item.payment_id}
                  </span>
                  <span className="text-slate-600 font-sans">···</span>
                  <span className="text-slate-400 font-sans text-[11px]">
                    {item.formatted_date}
                  </span>
                </div>
              </div>

              {/* Right Column: Actions, Amount, Status Badge (Matches Screenshot) */}
              <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
                {/* Receipt PDF Download Button */}
                <button
                  onClick={() => handleDownloadPdf(item)}
                  disabled={downloadingId === item.id}
                  title="Download Official Receipt PDF"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition shadow-sm disabled:opacity-50 active:scale-95"
                >
                  {downloadingId === item.id ? (
                    <Spinner size="sm" />
                  ) : (
                    <svg
                      className="w-3.5 h-3.5 text-slate-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  )}
                  Receipt
                </button>

                {/* Email Dispatch Button */}
                <button
                  onClick={() => handleSendEmail(item)}
                  disabled={sendingId === item.id}
                  title="Send Receipt PDF to Customer Email"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition shadow-sm disabled:opacity-50 active:scale-95"
                >
                  {sendingId === item.id ? (
                    <Spinner size="sm" />
                  ) : (
                    <svg
                      className="w-3.5 h-3.5 text-slate-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                      />
                    </svg>
                  )}
                  Email
                </button>

                {/* Amount */}
                <span className="text-white font-bold text-sm px-2 tracking-tight">
                  ₹{Math.round(item.amount)}
                </span>

                {/* Status Badge */}
                {item.status === 'paid' ? (
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded border text-emerald-400 border-emerald-500/40 bg-emerald-500/10 tracking-wider">
                    CAPTURED
                  </span>
                ) : item.status === 'pending' ? (
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded border text-amber-400 border-amber-500/40 bg-amber-500/10 tracking-wider">
                    PENDING
                  </span>
                ) : (
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded border text-rose-400 border-rose-500/40 bg-rose-500/10 tracking-wider">
                    {item.status.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {meta.last_page > 1 && (
        <div className="flex justify-end pt-2">
          <Pagination
            page={meta.current_page}
            lastPage={meta.last_page}
            onPageChange={(p) => setPage(p)}
          />
        </div>
      )}
    </div>
  );
}
