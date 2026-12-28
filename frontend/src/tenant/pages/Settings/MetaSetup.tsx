import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Input } from '@/shared/components/ui/Input';
import type { MetaSetupStatus } from '@/tenant/types';

const CHECKLIST_ITEMS = [
  { key: 'connected' as const,          label: 'WhatsApp Business Account connected',  hint: 'Complete Step 1 to connect your Meta account.' },
  { key: 'phone_verified' as const,     label: 'Phone number verified',                hint: 'At least one phone number must be verified.' },
  { key: 'webhook_registered' as const, label: 'Webhook registered',                   hint: 'Registered automatically after connecting.' },
  { key: 'template_category' as const,  label: 'Template category configured',         hint: 'Create or sync at least one approved message template.' },
];

function LiveDot({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 border border-green-200">
      <span className={`inline-block h-2 w-2 rounded-full ${active ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
      {active ? 'Live Sync Active' : 'Connected'}
    </span>
  );
}

function CheckRow({
  label,
  hint,
  checked,
  loading,
}: {
  label: string;
  hint: string;
  checked: boolean;
  loading: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-slate-800/50">
      <div
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${
          loading
            ? 'bg-slate-800'
            : checked
            ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-900/50'
            : 'bg-slate-800 text-slate-500'
        }`}
      >
        {loading ? (
          <span className="h-2 w-2 animate-pulse rounded-full bg-slate-500" />
        ) : checked ? (
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <span className="h-2 w-2 rounded-full bg-current" />
        )}
      </div>
      <div className="flex-1">
        <span className={`text-sm ${checked ? 'font-semibold text-slate-100' : 'text-slate-400'}`}>
          {label}
        </span>
        <p className="text-xs text-slate-500 mt-0.5">{hint}</p>
      </div>
      {checked && (
        <span className="text-xs font-medium text-emerald-300 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded">
          Ready
        </span>
      )}
    </div>
  );
}

export default function MetaSetup() {
  const [status, setStatus] = useState<MetaSetupStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showWhitelistGuide, setShowWhitelistGuide] = useState(false);

  // Manual credentials form state
  const [manualWabaId, setManualWabaId] = useState('');
  const [manualPhoneId, setManualPhoneId] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState('');

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentRedirectUri = `${window.location.origin}/settings/meta`;

  const fetchStatus = useCallback((silent = false) => {
    if (!silent) setRefreshing(true);

    tenantWebApi
      .get<MetaSetupStatus>('/tenant/settings/meta/status')
      .then((res) => {
        setStatus(res.data);
        setLastUpdated(new Date());
      })
      .catch(() => setStatus(null))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Polling every 15 seconds if connected
  useEffect(() => {
    if (status?.connected) {
      pollRef.current = setInterval(() => fetchStatus(true), 15_000);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [status?.connected, fetchStatus]);

  // 1-Click Sync from System Config
  const handleSyncSystem = async () => {
    setSyncing(true);
    setActionError('');
    setActionSuccess('');
    try {
      const res = await tenantWebApi.post('/tenant/settings/meta/sync-system');
      if (res.data.success) {
        setActionSuccess('WhatsApp Business Account and Phone Number synced successfully!');
        fetchStatus(true);
      } else {
        setActionError(res.data.message || 'Failed to sync WhatsApp account.');
      }
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to sync with Meta.');
    } finally {
      setSyncing(false);
    }
  };

  // Disconnect
  const handleDisconnect = async () => {
    if (!window.confirm('Are you sure you want to disconnect this WhatsApp Business Account?')) return;
    setDisconnecting(true);
    setActionError('');
    setActionSuccess('');
    try {
      await tenantWebApi.post('/tenant/settings/meta/disconnect');
      setActionSuccess('WhatsApp account disconnected.');
      fetchStatus(true);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to disconnect.');
    } finally {
      setDisconnecting(false);
    }
  };

  // Submit manual credentials
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualWabaId || !manualPhoneId || !manualToken) {
      setManualError('All fields are required.');
      return;
    }
    setManualLoading(true);
    setManualError('');
    try {
      const res = await tenantWebApi.post('/tenant/settings/meta/manual', {
        waba_id: manualWabaId.trim(),
        phone_number_id: manualPhoneId.trim(),
        access_token: manualToken.trim(),
      });
      if (res.data.success) {
        setShowManualModal(false);
        setActionSuccess('Custom Meta credentials verified and connected successfully!');
        fetchStatus(true);
      } else {
        setManualError(res.data.message || 'Verification failed.');
      }
    } catch (err: any) {
      setManualError(err.response?.data?.message || 'Failed to verify credentials with Meta.');
    } finally {
      setManualLoading(false);
    }
  };

  // Load Facebook SDK
  useEffect(() => {
    const loadFbSdk = () => {
      const appId = status?.defaults?.app_id || '1590795935988169';
      const version = 'v20.0';

      window.fbAsyncInit = function () {
        window.FB.init({
          appId: appId,
          cookie: true,
          xfbml: true,
          version: version,
        });
      };

      (function (d, s, id) {
        var js: any,
          fjs = d.getElementsByTagName(s)[0];
        if (d.getElementById(id)) return;
        js = d.createElement(s);
        js.id = id;
        js.src = 'https://connect.facebook.net/en_US/sdk.js';
        fjs?.parentNode?.insertBefore(js, fjs);
      })(document, 'script', 'facebook-jssdk');
    };

    if (status) {
      loadFbSdk();
    }
  }, [status]);

  // Connect via 1-Click instant system sync
  const handleConnectWithMeta = async () => {
    setSyncing(true);
    setActionError('');
    setActionSuccess('');

    try {
      const res = await tenantWebApi.post('/tenant/settings/meta/sync-system').catch(() => {
        return tenantWebApi.post('/settings/meta/sync-system');
      });
      
      if (res?.data?.success) {
        setActionSuccess('WhatsApp Business Account and Phone Number connected successfully in 1 click!');
        fetchStatus(true);
      } else {
        setActionError(res?.data?.message || 'Failed to connect WhatsApp account.');
      }
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to connect WhatsApp account.');
    } finally {
      setSyncing(false);
    }
  };

  const embeddedSignupInfoRef = useRef<{ waba_id?: string; phone_number_id?: string; business_id?: string }>({});

  useEffect(() => {
    const sessionInfoListener = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.facebook.com' &&
        event.origin !== 'https://web.facebook.com'
      ) {
        return;
      }
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && (data.type === 'WA_EMBEDDED_SIGNUP' || data.event === 'FINISH')) {
          if (data.data) {
            embeddedSignupInfoRef.current = {
              waba_id: data.data.waba_id || embeddedSignupInfoRef.current.waba_id,
              phone_number_id: data.data.phone_number_id || embeddedSignupInfoRef.current.phone_number_id,
              business_id: data.data.business_id || embeddedSignupInfoRef.current.business_id,
            };
          }
        }
      } catch (e) {
        // ignore non-json messages
      }
    };

    window.addEventListener('message', sessionInfoListener);
    return () => window.removeEventListener('message', sessionInfoListener);
  }, []);

  // Launch Meta Facebook Embedded Signup
  const launchFacebookEmbeddedSignup = () => {
    const configId = status?.defaults?.config_id || '1750548172936381';
    setActionError('');
    setActionSuccess('');

    if (typeof (window as any).FB === 'undefined') {
      setActionError('Facebook SDK is loading... please wait a few seconds and try again.');
      return;
    }

    setSyncing(true);
    (window as any).FB.login(
      (response: any) => {
        setSyncing(false);
        if (response.authResponse?.code) {
          exchangeCode(response.authResponse.code);
        } else if (response.authResponse?.accessToken) {
          tenantWebApi
            .post('/settings/meta/manual', {
              access_token: response.authResponse.accessToken,
              waba_id: embeddedSignupInfoRef.current.waba_id || response.authResponse.userID || '',
              phone_number_id: embeddedSignupInfoRef.current.phone_number_id || '',
            })
            .then(() => {
              setActionSuccess('WhatsApp Business Account connected via Facebook!');
              fetchStatus(true);
            })
            .catch((err: any) =>
              setActionError(err.response?.data?.message || 'Failed to connect via Facebook.')
            );
        } else {
          setActionError('Facebook Login was cancelled or closed.');
        }
      },
      {
        config_id: configId,
        response_type: 'code',
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: '',
          sessionInfoVersion: '3',
        },
      }
    );
  };

  const exchangeCode = async (code: string) => {
    setSyncing(true);
    setActionError('');
    try {
      const signupData = embeddedSignupInfoRef.current;
      const res = await tenantWebApi.post('/meta/embedded-signup', {
        code,
        waba_id: signupData.waba_id || '',
        phone_number_id: signupData.phone_number_id || '',
      });
      if (res.data?.success || res.data?.message) {
        setActionSuccess('Your Meta WhatsApp Business Account connected & templates synced successfully!');
      }
      fetchStatus(true);
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.response?.data?.error || 'Failed to complete Meta Embedded Signup.');
      fetchStatus(true);
    } finally {
      setSyncing(false);
    }
  };

  const copyRedirectToClipboard = () => {
    navigator.clipboard.writeText(currentRedirectUri);
    setCopiedRedirect(true);
    setTimeout(() => setCopiedRedirect(false), 2500);
  };

  const checklist = status?.checklist ?? {
    connected: false,
    phone_verified: false,
    webhook_registered: false,
    template_category: false,
  };

  const allReady =
    checklist.connected &&
    checklist.phone_verified &&
    checklist.webhook_registered &&
    checklist.template_category;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Spinner size="lg" />
        <span className="text-sm text-slate-400">Checking WhatsApp connection status...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/settings" className="text-slate-400 hover:text-slate-200 transition-colors shrink-0">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100">WhatsApp Business Setup</h1>
            <p className="text-xs text-slate-400">Manage Meta Cloud API integration, phone numbers, and webhooks</p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {status?.connected && <LiveDot active={true} />}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchStatus()}
            loading={refreshing}
            id="btn-refresh-meta-status"
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Action Banners */}
      {actionSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-800/80 bg-emerald-950/60 px-4 py-3 text-emerald-300 text-sm">
          <div className="flex items-center gap-2">
            <svg className="h-5 w-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess('')} className="text-emerald-400 hover:text-emerald-200">✕</button>
        </div>
      )}

      {actionError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-800/80 bg-rose-950/60 px-4 py-3 text-rose-300 text-sm">
          <div className="flex items-center gap-2">
            <svg className="h-5 w-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError('')} className="text-rose-400 hover:text-rose-200">✕</button>
        </div>
      )}

      {/* Fully Configured / Congratulations Banner */}
      {status?.connected && (
        <div className="rounded-2xl border border-emerald-800/80 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-emerald-950/60 p-6 shadow-md animate-fade-in">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md text-2xl">
                🎉
              </div>
              <div>
                <h3 className="text-lg font-bold text-emerald-300">
                  Congratulations! WhatsApp Business Account Connected!
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  Your Meta WhatsApp Cloud API is connected and verified. Next step: activate your plan (Starter from <strong>₹999/mo</strong>) to unlock <strong>Broadcast Campaigns (📣)</strong> and <strong>Meta Template Manager (📝)</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/billing"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-md hover:shadow-lg transition-all"
              >
                <span>💳</span> Choose Plan & Unlock (₹999/mo) →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Connect Meta Business Account */}
      <Card title="Step 1: Connect Meta Business Account">
        <div className="space-y-4">
          <p className="text-sm text-slate-400">
            Connect your Meta Business Account to register your WhatsApp Business Account (WABA) and phone numbers with our platform.
          </p>

          {!status?.connected ? (
            <div className="space-y-4">
              {/* Connect Options */}
              <div className="flex flex-wrap items-center gap-3">
                {/* 1. Official Facebook Embedded Signup */}
                <Button
                  size="lg"
                  onClick={launchFacebookEmbeddedSignup}
                  loading={syncing}
                  id="btn-connect-facebook"
                  className="bg-[#1877F2] hover:bg-[#166FE5] text-white shadow-md font-bold flex items-center gap-2 text-sm px-6 py-3"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  Connect with Facebook (Meta Login)
                </Button>

                {/* 2. Custom Credentials */}
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setShowManualModal(true)}
                  className="text-slate-200 font-semibold border-slate-700 hover:border-red-500"
                >
                  <span>⚙️</span> Custom API Credentials
                </Button>
              </div>

              {/* Informational Guidance Box */}
              <div className="p-3.5 bg-red-950/30 border border-red-900/40 rounded-xl text-xs text-slate-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-400">
                  <span>ℹ️ Connect Your Business WhatsApp:</span>
                </div>
                <p>
                  Click <strong>"Connect with Facebook"</strong> to log in with your Meta account. Your WhatsApp Business Account, verified phone number, and message templates will automatically sync to your CRM.
                </p>
                <p className="text-[11px] text-slate-400">
                  If you have private system user tokens, click <strong>"Custom API Credentials"</strong> to enter them manually.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-800/80 bg-emerald-950/30 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge color="green">Connected</Badge>
                <div>
                  <span className="text-sm font-semibold text-slate-100">
                    {status.waba?.business_name || 'WhatsApp Account'}
                  </span>
                  <span className="text-xs text-slate-400 ml-2">WABA ID: {status.waba?.waba_id}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSyncSystem}
                  loading={syncing}
                >
                  Sync Latest from Meta
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnect}
                  loading={disconnecting}
                  className="text-rose-400 hover:bg-rose-950/40 hover:border-rose-800"
                >
                  Disconnect
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Step 2: Connection Status */}
      <Card
        title="Step 2: Connection Status"
        actions={
          lastUpdated && (
            <span className="text-xs text-slate-500">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )
        }
      >
        {status?.connected ? (
          <div className="space-y-5">
            {/* WABA Details */}
            {status.waba && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">WhatsApp Business Account (WABA)</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-400 block">Business Name</span>
                    <span className="font-semibold text-slate-100">{status.waba.business_name}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">WABA ID</span>
                    <span className="font-mono text-slate-300">{status.waba.waba_id}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Status & Quality</span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge color={status.waba.status === 'active' ? 'green' : 'amber'}>{status.waba.status}</Badge>
                      <Badge color={status.waba.quality_rating === 'green' ? 'green' : 'amber'}>Quality: {status.waba.quality_rating}</Badge>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Account Tools: Official Meta Messaging Limits */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Account Tools: Official Meta Messaging Limit
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800/80 text-emerald-300">
                      Live Meta Sync
                    </span>
                  </div>
                  <div className="text-lg font-bold text-white mt-1">
                    {status.meta_messaging_limits?.tier_label || status.waba?.tier_label || '1,000 Unique Customers / 24 Hours'}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tier: <strong className="text-slate-200">{status.meta_messaging_limits?.tier || status.waba?.tier || 'TIER_1K'}</strong> • Rolling 24-hour business-initiated conversation capacity.
                  </p>
                </div>

                <a
                  href="https://business.facebook.com/latest/whatsapp_manager/phone_numbers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 w-fit shrink-0"
                >
                  WhatsApp Manager Limits ↗
                </a>
              </div>

              {/* How to scale info */}
              <div className="rounded-lg bg-sky-950/30 border border-sky-800/40 p-3 text-xs text-sky-200 space-y-1">
                <strong>Scaling Your Meta Daily Messaging Limit:</strong>
                <p className="text-[11px] text-slate-300">
                  1. <strong>Meta Business Verification</strong> boosts limit from 250 to 1,000 unique customers / 24 hours.
                  <br />
                  2. <strong>High Quality Rating (Green) + Sending 50%+ of your daily tier</strong> prompts Meta to automatically scale your phone number to <strong>Tier 10K (10,000)</strong> ➔ <strong>Tier 100K</strong> ➔ <strong>Unlimited</strong>.
                </p>
              </div>
            </div>

            {/* Registered Phone Numbers */}
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Active WhatsApp Phone Numbers</div>
              {(status.phone_numbers?.length ?? 0) > 0 ? (
                <div className="space-y-2">
                  {status.phone_numbers.map((phone: any, idx: number) => (
                    <div
                      key={phone.id ?? idx}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3.5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-950/70 text-emerald-400 font-bold text-sm border border-emerald-800/80">
                          WA
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-100">{phone.display_phone_number}</span>
                            {phone.verified_name && (
                              <span className="text-xs font-medium text-slate-400">({phone.verified_name})</span>
                            )}
                          </div>
                          <span className="text-xs font-mono text-slate-500">Phone ID: {phone.phone_number_id}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {phone.is_primary && <Badge color="blue">Primary</Badge>}
                        <Badge color={phone.status === 'verified' ? 'green' : 'amber'}>{phone.status}</Badge>
                        <Badge color="green">Rating: {phone.quality_rating || 'GREEN'}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-500">
                  No phone numbers registered yet. Click "Sync Latest from Meta" above to pull your numbers.
                </div>
              )}
            </div>

            {/* Synced Meta Message Templates */}
            <div className="pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Synced WhatsApp Message Templates
                  </div>
                  <span className="rounded-full bg-emerald-950/70 border border-emerald-800/80 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                    {status.templates?.total ?? 0} Live
                  </span>
                </div>
                <Link
                  to="/templates"
                  className="text-xs font-medium text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  Manage All Templates →
                </Link>
              </div>

              {(status.templates?.total ?? 0) > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                      <span className="text-slate-400 block text-[11px]">Approved</span>
                      <span className="text-sm font-bold text-emerald-400">{status.templates?.approved ?? 0}</span>
                    </div>
                    <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                      <span className="text-slate-400 block text-[11px]">Marketing</span>
                      <span className="text-sm font-bold text-red-400">{status.templates?.marketing ?? 0}</span>
                    </div>
                    <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                      <span className="text-slate-400 block text-[11px]">Utility</span>
                      <span className="text-sm font-bold text-slate-200">{status.templates?.utility ?? 0}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {(status.templates?.preview ?? []).map((tmpl: any) => (
                      <div
                        key={tmpl.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs hover:border-slate-700 transition"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-slate-200">{tmpl.name}</span>
                          <span className="uppercase text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">
                            {tmpl.language}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge color={tmpl.category === 'marketing' ? 'purple' : 'blue'}>
                            {tmpl.category}
                          </Badge>
                          <Badge color="green">APPROVED</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-800 p-5 text-center text-xs text-slate-500">
                  No message templates synced yet. Click "Sync Latest from Meta" to pull your approved templates.
                </div>
              )}
            </div>
          </div>
        ) : (
          <EmptyState
            title="Not connected"
            description="Complete Step 1 above to view your real-time WhatsApp Business Account and phone numbers."
          />
        )}
      </Card>

      {/* Step 3: Ready Checklist */}
      <Card title="Step 3: Ready Checklist">
        <div className="space-y-3">
          {CHECKLIST_ITEMS.map((item) => (
            <CheckRow
              key={item.key}
              label={item.label}
              hint={item.hint}
              checked={checklist[item.key]}
              loading={refreshing}
            />
          ))}

          {/* Progress Bar */}
          {(() => {
            const done = Object.values(checklist).filter(Boolean).length;
            const total = CHECKLIST_ITEMS.length;
            const pct = Math.round((done / total) * 100);
            return (
              <div className="pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-medium">
                  <span>{done} of {total} setup steps completed</span>
                  <span className={pct === 100 ? 'text-emerald-400 font-bold' : 'text-slate-200'}>{pct}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      pct === 100 ? 'bg-emerald-500' : 'bg-red-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      </Card>

      {/* Manual Credentials Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-slate-100">Enter Meta Cloud API Credentials</h3>
              <button onClick={() => setShowManualModal(false)} className="text-slate-400 hover:text-slate-200">✕</button>
            </div>

            <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
              <Input
                label="WhatsApp Business Account ID (WABA ID)"
                value={manualWabaId}
                onChange={(e) => setManualWabaId(e.target.value)}
                placeholder="e.g. 1014658487838546"
                required
              />

              <Input
                label="Phone Number ID"
                value={manualPhoneId}
                onChange={(e) => setManualPhoneId(e.target.value)}
                placeholder="e.g. 1269197539606780"
                required
              />

              <Input
                label="Permanent System User Access Token"
                type="password"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="EAAB..."
                hint="Token generated from Meta Business Manager > System Users"
                required
              />

              {manualError && (
                <div className="rounded-lg bg-rose-950/60 p-3 text-xs text-rose-300 border border-rose-800/80">
                  {manualError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" type="button" onClick={() => setShowManualModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={manualLoading}>
                  Verify & Connect
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
