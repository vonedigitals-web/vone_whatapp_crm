import React, { useState, useEffect, useRef } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { formatCurrency, timeAgo } from '@/shared/utils/formatters';
import { WhatsAppBrandIcon } from '@/tenant/components/icons/TenantIcons';

export interface ProfileOrderRecord {
  id: number;
  display_name: string;
  profile_picture_url: string | null;
  amount: number;
  currency: string;
  payment_id: string;
  payment_status: string;
  invoice_number?: string;
  receipt_url?: string;
  meta_status: string;
  created_at: string;
}

interface WhatsAppProfileData {
  connected: boolean;
  phone_number_id?: string;
  display_phone_number?: string;
  verified_name?: string;
  profile_picture_url?: string | null;
  about?: string;
  description?: string;
  email?: string;
  vertical?: string;
  websites?: string[];
  name_status?: string;
  new_display_name?: string | null;
  new_name_status?: string;
  quality_rating?: string;
  updates_count: number;
  is_first_free: boolean;
  price_per_update: number;
  currency: string;
  razorpay_key_id?: string;
  recent_orders?: ProfileOrderRecord[];
  meta_timelines?: {
    profile_picture: string;
    display_name: string;
  };
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function WhatsAppProfile() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<WhatsAppProfileData | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [about, setAbout] = useState('');
  const [description, setDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receiptInfo, setReceiptInfo] = useState<{ url: string; number: string; email: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load profile data
  const loadProfile = async () => {
    try {
      setErrorMsg(null);
      const res = await tenantWebApi.get<WhatsAppProfileData>('/whatsapp-profile');
      setProfile(res.data);
      setDisplayName(res.data.new_display_name || res.data.verified_name || '');
      setAbout(res.data.about || '');
      setDescription(res.data.description || '');
      if (res.data.profile_picture_url) {
        setPreviewUrl(res.data.profile_picture_url);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load WhatsApp profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();

    // Dynamically load Razorpay SDK script if not already present
    if (!document.getElementById('razorpay-sdk-script')) {
      const script = document.createElement('script');
      script.id = 'razorpay-sdk-script';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  // Handle image file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg('Image size cannot exceed 5MB. Please choose a smaller image.');
        return;
      }

      // Validate image format
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
        setErrorMsg('Please upload a valid image file (JPEG, PNG, or WEBP).');
        return;
      }

      setSelectedFile(file);
      setErrorMsg(null);

      // Create preview
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
    }
  };

  // Re-sync with Meta
  const handleSyncMeta = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await tenantWebApi.post('/whatsapp-profile/sync-meta');
      await loadProfile();
      setSuccessMsg(res.data?.message || 'Profile synchronized with Meta Cloud API.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync with Meta.');
    } finally {
      setSyncing(false);
    }
  };

  // Execute actual submission to backend
  const executeProfileUpdate = async (paymentId?: string) => {
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData();
      if (selectedFile) {
        formData.append('image', selectedFile);
      }
      if (displayName && displayName !== profile?.verified_name) {
        formData.append('display_name', displayName);
      }
      if (about) {
        formData.append('about', about);
      }
      if (description) {
        formData.append('description', description);
      }
      if (paymentId) {
        formData.append('payment_id', paymentId);
      }

      const res = await tenantWebApi.post('/whatsapp-profile/update', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSuccessMsg(
        res.data?.message ||
          'Profile update submitted! Picture reflects in 5-15 min, Display Name in 2-24 hours.'
      );

      if (res.data?.receipt_url) {
        setReceiptInfo({
          url: res.data.receipt_url,
          number: res.data.invoice_number || '',
          email: res.data.recipient_email || '',
        });
      }

      setShowConfirmModal(false);
      setSelectedFile(null);
      await loadProfile();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit profile update.');
    } finally {
      setSaving(false);
    }
  };

  // Initiate process: check if free or paid
  const handleInitiateUpdate = () => {
    if (!selectedFile && displayName === profile?.verified_name && about === profile?.about && description === profile?.description) {
      setErrorMsg('Please select a new profile picture or edit your display name before submitting.');
      return;
    }
    setErrorMsg(null);
    setShowConfirmModal(true);
  };

  // Process confirmation (handle Razorpay if paid)
  const handleConfirmSubmit = async () => {
    if (profile?.is_first_free) {
      // 1st time is 100% Free!
      await executeProfileUpdate();
      return;
    }

    // 2nd time onwards: User pays ₹40
    setSaving(true);
    try {
      const orderRes = await tenantWebApi.post('/whatsapp-profile/create-order');
      const orderData = orderRes.data;

      if (orderData.is_free) {
        await executeProfileUpdate();
        return;
      }

      const rzpKey = orderData.key_id || profile?.razorpay_key_id;
      if (!rzpKey || typeof window.Razorpay === 'undefined') {
        // Fallback simulation if razorpay keys not loaded
        await executeProfileUpdate('pay_demo_' + Date.now());
        return;
      }

      const options = {
        key: rzpKey,
        amount: orderData.amount || 4000,
        currency: 'INR',
        name: 'VONE WhatsApp CRM',
        description: 'WhatsApp Profile Picture & Name Change (₹40)',
        order_id: orderData.order_id,
        handler: async function (response: any) {
          await executeProfileUpdate(response.razorpay_payment_id || response.razorpay_order_id);
        },
        prefill: {
          name: profile?.verified_name || 'Business User',
        },
        theme: {
          color: '#2563eb',
        },
        modal: {
          ondismiss: function () {
            setSaving(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to initialize payment.');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const initialLetter = (profile?.verified_name || 'V').trim().charAt(0).toUpperCase();

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-16 px-1 sm:px-3 animate-fade-in font-sans">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-sm shadow-emerald-950/50">
              <WhatsAppBrandIcon className="w-6 h-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  WhatsApp Business Profile & Branding
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Meta Cloud API Live
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Customize your official WhatsApp Business avatar, display name, and about status with real-time Meta synchronization.
              </p>
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleSyncMeta}
          disabled={syncing}
          className="text-xs h-9 px-4 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 self-start sm:self-auto rounded-xl shadow-sm transition-all"
        >
          {syncing ? '🔄 Syncing with Meta...' : '🔄 Re-Sync Meta Status'}
        </Button>
      </div>

      {/* Generated Receipt Notification Banner */}
      {receiptInfo && (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-teal-950/80 border border-emerald-600/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl animate-fade-in">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xl shrink-0 border border-emerald-500/30">
              📄
            </div>
            <div>
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <span>Official Payment Receipt Generated!</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {receiptInfo.number || 'PAID'}
                </span>
              </div>
              <p className="text-xs text-emerald-200/90 mt-0.5">
                A PDF copy of this official receipt has been dispatched to{' '}
                <span className="text-white font-semibold">{receiptInfo.email || 'your account email'}</span>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <a
              href={receiptInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/60 transition-all"
            >
              <span>Download PDF Receipt</span>
              <span>↓</span>
            </a>
            <button
              onClick={() => setReceiptInfo(null)}
              className="text-xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800"
              title="Dismiss banner"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Pricing & Policy Rate Card */}
      <div className={`rounded-2xl border p-5 shadow-xl transition-all ${
        profile?.is_first_free 
          ? 'border-emerald-600/40 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900'
          : 'border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border ${
              profile?.is_first_free 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                : 'bg-red-500/10 text-red-400 border-red-500/30'
            }`}>
              {profile?.is_first_free ? '🎉' : '💳'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  profile?.is_first_free 
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                    : 'bg-red-500/20 text-red-300 border border-red-500/40'
                }`}>
                  {profile?.is_first_free ? 'Complimentary 1st Update Active' : 'Standard Rate: ₹40 / Update'}
                </span>
                <span className="text-xs font-semibold text-slate-300 bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-700/60">
                  Updates Used: <strong className="text-white">{profile?.updates_count || 0}</strong>
                </span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1.5">
                {profile?.is_first_free 
                  ? 'Your 1st WhatsApp Business Profile Setup is 100% FREE' 
                  : 'Subsequent Profile Updates: ₹40 per submission'}
              </h4>
              <p className="text-xs text-slate-400 mt-0.5 max-w-2xl leading-relaxed">
                {profile?.is_first_free 
                  ? 'Upload your official brand logo and register your display name without any charge. Automated tax receipts will be generated for every transaction.' 
                  : 'You have utilized your free initial setup. Each subsequent profile avatar or verified name change costs ₹40 including automated PDF receipt dispatch.'}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center md:flex-col md:items-end justify-between border-t md:border-t-0 border-slate-800 pt-3 md:pt-0">
            <div className="flex items-baseline gap-1.5">
              <span className={`text-3xl font-black ${profile?.is_first_free ? 'text-emerald-400' : 'text-white'}`}>
                {profile?.is_first_free ? '₹0' : '₹40'}
              </span>
              <span className="text-xs font-medium text-slate-400">INR</span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium">
              {profile?.is_first_free ? '100% Complimentary' : 'per change submission'}
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMsg && (
        <div className="rounded-2xl border border-emerald-600/60 bg-emerald-950/80 p-4 text-xs text-emerald-200 flex items-center justify-between shadow-lg animate-fade-in">
          <div className="flex items-center gap-2.5">
            <span className="text-base">✅</span>
            <span className="font-medium">{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-white px-2 py-1">✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-600/60 bg-red-950/80 p-4 text-xs text-red-200 flex items-center justify-between shadow-lg animate-fade-in">
          <div className="flex items-center gap-2.5">
            <span className="text-base">⚠️</span>
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-white px-2 py-1">✕</button>
        </div>
      )}

      {/* Main Full-Width Grid: Live Smartphone Preview (Left) & Studio Form (Right) */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Col: WhatsApp Live Smartphone Simulator */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Live WhatsApp Business Preview
                </h3>
              </div>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-full">
                Interactive
              </span>
            </div>

            {/* Realistic WhatsApp Smartphone Card Simulation */}
            <div className="rounded-2xl border border-slate-800 bg-[#111b21] overflow-hidden shadow-2xl">
              {/* WhatsApp App Top Bar */}
              <div className="bg-[#202c33] px-4 py-3 flex items-center justify-between border-b border-[#2a3942]">
                <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
                  <span className="text-sm">←</span>
                  <span>Business Info</span>
                </div>
                <div className="flex items-center gap-3 text-slate-400 text-xs">
                  <span>⋮</span>
                </div>
              </div>

              {/* Profile Avatar & Primary Identifiers */}
              <div className="p-6 text-center bg-gradient-to-b from-[#111b21] to-[#0c1317] border-b border-[#2a3942]/60">
                <div className="relative inline-block mx-auto mb-3">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="WhatsApp Profile"
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-[#00a884] shadow-xl mx-auto"
                    />
                  ) : (
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#00a884]/20 border-4 border-[#00a884] flex items-center justify-center font-black text-3xl sm:text-4xl text-[#00a884] shadow-xl mx-auto">
                      {initialLetter}
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 w-5 h-5 bg-[#00a884] border-3 border-[#111b21] rounded-full shadow-md" title="Online & Active" />
                </div>

                <div className="flex items-center justify-center gap-1.5">
                  <h4 className="text-base sm:text-lg font-bold text-white tracking-tight truncate max-w-[260px]">
                    {displayName || profile?.verified_name || 'Business Name'}
                  </h4>
                  <span className="w-4 h-4 rounded-full bg-[#00a884] text-white flex items-center justify-center text-[10px] font-bold shadow-sm" title="Meta Verified Business">
                    ✓
                  </span>
                </div>

                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {profile?.display_phone_number || '+91 99661 92920'}
                </p>

                {/* Meta Name Verification Pill */}
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#202c33] border border-[#2a3942]">
                  <span className="text-slate-400">Meta Status:</span>
                  <span className={
                    profile?.new_name_status === 'PENDING_REVIEW'
                      ? 'text-amber-400 font-bold'
                      : 'text-[#00a884] font-bold'
                  }>
                    {profile?.new_name_status === 'PENDING_REVIEW' 
                      ? '⏳ Under Review' 
                      : (profile?.name_status === 'APPROVED' ? '✓ Verified' : (profile?.name_status || '✓ Active'))}
                  </span>
                </div>
              </div>

              {/* WhatsApp Profile Details Sections */}
              <div className="p-4 space-y-3.5 text-xs text-slate-300">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-[#202c33]/50 border border-[#2a3942]/40">
                  <span className="text-base text-slate-400 mt-0.5">ℹ️</span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                      About Status
                    </span>
                    <p className="text-white text-xs leading-relaxed break-words font-medium">
                      {about || 'Digital Marketing & CRM Solutions'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-[#202c33]/50 border border-[#2a3942]/40">
                  <span className="text-base text-slate-400 mt-0.5">🏢</span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                      Business Description
                    </span>
                    <p className="text-slate-300 text-xs leading-relaxed break-words">
                      {description || 'Customer support desk and marketing updates.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Meta Propagation & Review Timelines Card */}
            <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-sky-400">
                <span className="text-sm">⏱️</span>
                <span>Meta Review & Propagation Timelines:</span>
              </div>
              <div className="space-y-2 text-slate-300 pl-1">
                <div className="flex items-center justify-between text-xs bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-medium">📷 Profile Photo:</span>
                  <span className="font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-lg border border-emerald-800/60">
                    Syncs in 5 – 15 mins
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-medium">🏷️ Display Name:</span>
                  <span className="font-bold text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-lg border border-amber-800/60">
                    Reviewed in 2 – 24 hrs
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Profile Customization Studio Form */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 sm:p-7 shadow-2xl backdrop-blur-md space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>🎨</span>
                <span>Profile Customization Studio</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload your company image and configure your official business identifiers.
              </p>
            </div>

            {/* Step 1: Upload Actual Image File (NOT A URL) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-black">1</span>
                  <span>Upload Profile Picture (Actual File)</span>
                </label>
                <span className="text-[11px] text-slate-400 font-medium">JPG, PNG or WEBP (Max 5MB)</span>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700/80 hover:border-red-500 rounded-2xl p-6 text-center cursor-pointer transition-all bg-slate-950/60 hover:bg-slate-950 group"
              >
                <div className="flex flex-col items-center justify-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 group-hover:scale-110 transition-transform shadow-inner">
                    {previewUrl ? (
                      <img src={previewUrl} alt="" className="w-full h-full rounded-2xl object-cover" />
                    ) : (
                      <span className="text-2xl">📷</span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white group-hover:text-red-400 transition-colors">
                      {selectedFile ? selectedFile.name : 'Click to Browse or Drag Image Here'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Upload your high-resolution business logo or brand icon from your PC/Mobile
                    </p>
                  </div>
                  {selectedFile ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                      ✓ Selected: {(selectedFile.size / 1024).toFixed(1)} KB
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      Choose Image File
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2: WhatsApp Display Name */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-black">2</span>
                  <span>WhatsApp Verified Display Name</span>
                </label>
                {profile?.new_name_status === 'PENDING_REVIEW' && (
                  <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                    ⏳ Name Under Review
                  </span>
                )}
              </div>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. V One Digitals"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all shadow-inner"
              />
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Must accurately represent your business name. Avoid special characters, emojis, or generic terms (e.g. "Services").
              </p>
            </div>

            {/* Step 3: About & Description */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    About Status Text
                  </label>
                  <span className="text-[10px] text-slate-500 font-mono">{about.length}/139</span>
                </div>
                <input
                  type="text"
                  maxLength={139}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  placeholder="e.g. Digital Marketing & CRM Solutions"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition-all shadow-inner"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Business Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary of your products and services..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition-all resize-none shadow-inner"
                />
              </div>
            </div>

            {/* Step 4: Submission Action & Pricing Breakdown */}
            <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-400">
                <span>Fee Due: </span>
                <strong className={`text-base font-extrabold ${profile?.is_first_free ? 'text-emerald-400' : 'text-white'}`}>
                  {profile?.is_first_free ? '₹0 (Free 1st Update)' : '₹40 INR'}
                </strong>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Includes automated tax receipt & PDF generation
                </span>
              </div>

              <Button
                variant="primary"
                onClick={handleInitiateUpdate}
                disabled={saving}
                className={`px-7 py-3 text-xs font-black shadow-xl rounded-xl transition-all ${
                  profile?.is_first_free
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/60'
                    : 'bg-red-600 hover:bg-red-500 text-white shadow-red-950/60'
                }`}
              >
                {saving 
                  ? 'Processing...' 
                  : profile?.is_first_free 
                  ? '🚀 Submit Free Profile Update' 
                  : '💳 Pay ₹40 & Submit Update'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Update & Payment Receipts History */}
      {profile?.recent_orders && profile.recent_orders.length > 0 && (
        <Card className="p-6 border-slate-800 bg-slate-900/90 shadow-xl space-y-4 rounded-3xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="text-lg">📄</span>
              <h3 className="font-bold text-white text-sm">
                Profile Changes & Payment Receipts History
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-semibold bg-slate-800 px-2.5 py-0.5 rounded-full">
              {profile.recent_orders.length} record{profile.recent_orders.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/90 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Display Name</th>
                  <th className="py-3 px-4 font-bold">Type & Fee</th>
                  <th className="py-3 px-4 font-bold">Payment ID</th>
                  <th className="py-3 px-4 font-bold">Meta Status</th>
                  <th className="py-3 px-4 font-bold text-right">PDF Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {profile.recent_orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {timeAgo(ord.created_at)}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">
                      {ord.display_name || '—'}
                    </td>
                    <td className="py-3 px-4">
                      {ord.amount > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800/80">
                          ₹40.00 Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800/80">
                          1st Free
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] font-mono text-slate-400">
                      {ord.payment_id || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        color={
                          ord.meta_status === 'pending_meta_review'
                            ? 'amber'
                            : 'green'
                        }
                      >
                        {ord.meta_status === 'pending_meta_review'
                          ? '⏳ Review Pending'
                          : '✓ Applied'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <a
                        href={ord.receipt_url || `https://vonecrm.vonedigitals.com/api/tenant/whatsapp-profile/receipt/${ord.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-sky-400 border border-slate-700 hover:border-sky-500 transition-all shadow-sm"
                      >
                        <span>📄</span>
                        <span>Download PDF</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirmation & Meta Timing Pop-up Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in font-sans">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl p-2 rounded-2xl bg-slate-800">📋</span>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Confirm WhatsApp Profile Update
                  </h3>
                  <span className="text-xs text-slate-400">
                    Review official Meta timelines & charges
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Summary List */}
            <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">Display Name:</span>
                <strong className="text-white font-bold">{displayName || profile?.verified_name}</strong>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">Profile Picture:</span>
                <strong className={selectedFile ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                  {selectedFile ? 'New Image Selected' : 'Unchanged'}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-300 border-t border-slate-800 pt-2.5">
                <span className="text-slate-400">Update Fee:</span>
                <strong className={profile?.is_first_free ? 'text-emerald-400 font-bold text-sm' : 'text-white font-bold text-sm'}>
                  {profile?.is_first_free ? 'FREE (1st Update)' : '₹40 INR'}
                </strong>
              </div>
            </div>

            {/* Meta Official Timelines Breakdown */}
            <div className="rounded-2xl border border-amber-800/60 bg-amber-950/30 p-4 space-y-2 text-xs text-amber-200">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <span>⏱️</span>
                <span>Meta Review & Propagation Timeline</span>
              </div>
              <div className="space-y-1.5 text-[11.5px] text-amber-200/90 leading-relaxed">
                <p>
                  • <strong>Profile Picture:</strong> Reflects on WhatsApp within <strong>5 to 15 minutes</strong> after upload.
                </p>
                <p>
                  • <strong>Display Name:</strong> Meta reviews display names to prevent impersonation. Automated & manual review takes between <strong>2 hours to 24 hours</strong>.
                </p>
                <p className="text-[10.5px] text-amber-400/80 pt-1 italic">
                  Note: Your existing profile remains active while the new name is under review.
                </p>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmModal(false)}
                disabled={saving}
                className="text-xs border-slate-700 bg-slate-800 text-slate-300 rounded-xl"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmSubmit}
                disabled={saving}
                className={`text-xs font-black px-5 py-2.5 rounded-xl shadow-lg ${
                  profile?.is_first_free
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/60'
                    : 'bg-red-600 hover:bg-red-500 text-white shadow-red-950/60'
                }`}
              >
                {saving 
                  ? 'Processing...' 
                  : profile?.is_first_free 
                  ? 'Confirm & Apply Free Update' 
                  : 'Proceed to Pay ₹40 & Update'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
