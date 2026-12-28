import { useState, useEffect, FormEvent } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';

interface MetaRates {
  currency: string;
  marketing_rate: number;
  utility_rate: number;
  service_rate: number;
  auth_rate: number;
  markup_percent: number;
  free_service_conversations: number;
}

interface ApiKeys {
  meta_app_id: string;
  meta_app_secret: string;
  meta_system_user_token: string;
  meta_config_id: string;
  meta_webhook_verify_token: string;
  meta_api_version: string;
  groq_api_key: string;
  openai_api_key: string;
  razorpay_key_id: string;
  razorpay_key_secret: string;
  razorpay_webhook_secret: string;
  stripe_public_key: string;
  stripe_secret_key: string;
  smtp_host: string;
  smtp_port: string;
  smtp_username: string;
  smtp_password: string;
  smtp_from_name: string;
}

interface PlatformSettings {
  app_name: string;
  support_email: string;
  trial_days: number;
  abuse_thresholds: {
    high: number;
    warning: number;
    critical: number;
  };
  meta_rates?: MetaRates;
  api_keys?: ApiKeys;
  [key: string]: unknown;
}

interface TestResult {
  service: string;
  status: 'valid' | 'invalid' | 'missing' | 'warning' | 'error' | 'skipped';
  message: string;
  latency_ms?: number;
  details?: Record<string, unknown>;
}

const DEFAULT_META_RATES: MetaRates = {
  currency: 'INR',
  marketing_rate: 0.85,
  utility_rate: 0.35,
  service_rate: 0.30,
  auth_rate: 0.30,
  markup_percent: 15,
  free_service_conversations: 1000,
};

const DEFAULT_API_KEYS: ApiKeys = {
  meta_app_id: '',
  meta_app_secret: '',
  meta_system_user_token: '',
  meta_config_id: '',
  meta_webhook_verify_token: 'vone_wh_verify_token',
  meta_api_version: 'v20.0',
  groq_api_key: '',
  openai_api_key: '',
  razorpay_key_id: '',
  razorpay_key_secret: '',
  razorpay_webhook_secret: '',
  stripe_public_key: '',
  stripe_secret_key: '',
  smtp_host: 'smtp.gmail.com',
  smtp_port: '587',
  smtp_username: '',
  smtp_password: '',
  smtp_from_name: 'V ONE DIGITALS',
};

const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham (AED)' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real (BRL)' },
];

export default function PlatformSettings() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingKeys, setTestingKeys] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, TestResult> | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'rates' | 'apikeys' | 'branding' | 'abuse'>('apikeys');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  useEffect(() => {
    adminApi
      .get<{ data: PlatformSettings }>('/platform-settings')
      .then((res) => {
        const data = res.data?.data ?? res.data;
        if (data) {
          if (!data.meta_rates) data.meta_rates = { ...DEFAULT_META_RATES };
          if (!data.api_keys) data.api_keys = { ...DEFAULT_API_KEYS };
        }
        setSettings(data);
      })
      .catch(() => setSettings(null))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (field: string, value: unknown) => {
    setSettings((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleThresholdChange = (field: string, value: number) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            abuse_thresholds: { ...(prev.abuse_thresholds ?? {}), [field]: value },
          }
        : prev
    );
  };

  const handleMetaRateChange = (field: keyof MetaRates, value: unknown) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const currentRates = prev.meta_rates ?? { ...DEFAULT_META_RATES };
      return {
        ...prev,
        meta_rates: {
          ...currentRates,
          [field]: value,
        },
      };
    });
  };

  const handleApiKeyChange = (field: keyof ApiKeys, value: string) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const currentKeys = prev.api_keys ?? { ...DEFAULT_API_KEYS };
      return {
        ...prev,
        api_keys: {
          ...currentKeys,
          [field]: value,
        },
      };
    });
  };

  const toggleSecret = (field: string) => {
    setShowSecrets((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const copyWebhookUrl = () => {
    const url = `${window.location.origin}/api/webhooks/whatsapp`;
    navigator.clipboard.writeText(url);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  const handleTestApiKeys = async () => {
    if (!settings?.api_keys) return;
    setTestingKeys(true);
    setTestResults(null);
    try {
      const res = await adminApi.post<{ data: Record<string, TestResult> }>('/platform-settings/test-keys', {
        api_keys: settings.api_keys,
      });
      const data = res.data?.data ?? res.data;
      setTestResults(data);
      setMessage({ text: 'API integration diagnostics completed live!', type: 'success' });
    } catch {
      setMessage({ text: 'Failed to complete API test. Please check server logs.', type: 'error' });
    } finally {
      setTestingKeys(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    try {
      await adminApi.put('/platform-settings', { settings });
      setMessage({ text: 'Platform configuration, API keys, and Meta rates saved successfully!', type: 'success' });
    } catch {
      setMessage({ text: 'Failed to save settings. Please check server logs.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <Spinner size="lg" />
        <p className="text-sm text-gray-500 font-medium">Loading platform configuration...</p>
      </div>
    );
  }

  if (!settings) {
    return (
      <Card>
        <EmptyState title="Settings unavailable" description="Could not load platform settings." />
      </Card>
    );
  }

  const rates: MetaRates = settings.meta_rates ?? DEFAULT_META_RATES;
  const apiKeys: ApiKeys = settings.api_keys ?? DEFAULT_API_KEYS;
  const markupMultiplier = 1 + (Number(rates.markup_percent) || 0) / 100;
  const currencyObj = CURRENCIES.find((c) => c.code === rates.currency) || CURRENCIES[0];
  const sym = currencyObj.symbol;

  const effectiveRates = {
    marketing: (Number(rates.marketing_rate) * markupMultiplier).toFixed(4),
    utility: (Number(rates.utility_rate) * markupMultiplier).toFixed(4),
    service: (Number(rates.service_rate) * markupMultiplier).toFixed(4),
    auth: (Number(rates.auth_rate) * markupMultiplier).toFixed(4),
  };

  const renderStatusBadge = (res?: TestResult) => {
    if (!res) return null;
    switch (res.status) {
      case 'valid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <span>✓ Verified</span>
            {res.latency_ms && <span className="opacity-75">({res.latency_ms}ms)</span>}
          </span>
        );
      case 'invalid':
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            <span>✕ Invalid / Failed</span>
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            <span>⚠ Warning</span>
          </span>
        );
      case 'missing':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
            <span>Not Configured</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
            <span>Skipped</span>
          </span>
        );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Platform Settings &amp; API Keys</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Configure Meta credentials, verify live API keys, set conversation rates, profit margins, and payment gateways.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleTestApiKeys}
            disabled={testingKeys}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-950/70 text-red-300 border border-red-800/80 hover:bg-red-900/60 transition-colors shadow-sm disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {testingKeys ? <Spinner size="sm" /> : <span>⚡</span>}
            <span>{testingKeys ? 'Testing...' : 'Test Real API Keys'}</span>
          </button>
          <Button type="submit" size="sm" loading={saving} className="shadow-sm whitespace-nowrap">
            Save All Changes
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-1 overflow-x-auto pb-0 scrollbar-thin">
        <button
          type="button"
          onClick={() => setActiveTab('apikeys')}
          className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'apikeys'
              ? 'border-red-500 text-red-400 bg-red-950/40 rounded-t-lg'
              : 'border-transparent text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          🔑 API Keys
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rates')}
          className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'rates'
              ? 'border-red-500 text-red-400 bg-red-950/40 rounded-t-lg'
              : 'border-transparent text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          💰 Meta Rates
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'branding'
              ? 'border-red-500 text-red-400 bg-red-950/40 rounded-t-lg'
              : 'border-transparent text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          🏢 Branding
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('abuse')}
          className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'abuse'
              ? 'border-red-500 text-red-400 bg-red-950/40 rounded-t-lg'
              : 'border-transparent text-slate-400 hover:text-white hover:border-slate-700'
          }`}
        >
          🛡️ Security
        </button>
      </div>

      {message && (
        <div
          className={`flex items-center gap-3 rounded-lg p-4 text-sm font-medium ${
            message.type === 'success'
              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80'
              : 'bg-red-950/60 text-red-300 border border-red-800/80'
          }`}
        >
          <span>{message.type === 'success' ? '✓' : '⚠'}</span>
          <span>{message.text}</span>
        </div>
      )}

      {/* Live Test Results Summary Banner (if tested) */}
      {testResults && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">🩺</span>
              <h3 className="text-sm font-bold text-white">
                Live Backend API Connectivity Health Report
              </h3>
            </div>
            <button
              type="button"
              onClick={handleTestApiKeys}
              disabled={testingKeys}
              className="text-xs font-semibold text-red-400 hover:text-red-300 hover:underline"
            >
              Re-run Diagnostic
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Object.entries(testResults).map(([key, res]) => (
              <div key={key} className="bg-slate-950 rounded-lg p-3 border border-slate-800 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{res.service}</span>
                  {renderStatusBadge(res)}
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{res.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 1: API KEYS & CREDENTIALS */}
      {activeTab === 'apikeys' && (
        <div className="space-y-8">
          {/* Section 1: Meta Platform App & Embedded Signup */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">📱</span>
                <h2 className="text-lg font-bold text-white">Meta / WhatsApp Cloud API & Embedded Signup</h2>
                {testResults?.meta && renderStatusBadge(testResults.meta)}
              </div>
              <span className="text-xs bg-red-950/60 border border-red-800/80 text-red-400 font-semibold px-2.5 py-1 rounded-full">
                Platform Gateway
              </span>
            </div>
            
            <Card>
              <div className="p-2 space-y-4">
                <p className="text-xs text-slate-400">
                  Your platform Facebook Developer App credentials. All tenant WhatsApp Embedded Signup flows route through this app.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Meta App ID"
                    value={apiKeys.meta_app_id}
                    onChange={(e) => handleApiKeyChange('meta_app_id', e.target.value)}
                    placeholder="e.g. 123456789012345"
                  />

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Meta App Secret
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.meta_app_secret ? 'text' : 'password'}
                        value={apiKeys.meta_app_secret}
                        onChange={(e) => handleApiKeyChange('meta_app_secret', e.target.value)}
                        placeholder="e.g. 8f9a2b3c4d5e..."
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('meta_app_secret')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.meta_app_secret ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Platform System User Permanent Token
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.meta_system_user_token ? 'text' : 'password'}
                        value={apiKeys.meta_system_user_token}
                        onChange={(e) => handleApiKeyChange('meta_system_user_token', e.target.value)}
                        placeholder="EAABw..."
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('meta_system_user_token')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.meta_system_user_token ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      System user token with <code>whatsapp_business_management</code> & <code>whatsapp_business_messaging</code> permissions.
                    </p>
                  </div>

                  <Input
                    label="Embedded Signup Config ID"
                    value={apiKeys.meta_config_id}
                    onChange={(e) => handleApiKeyChange('meta_config_id', e.target.value)}
                    placeholder="e.g. 987654321098765"
                  />

                  <Input
                    label="Webhook Verify Token"
                    value={apiKeys.meta_webhook_verify_token}
                    onChange={(e) => handleApiKeyChange('meta_webhook_verify_token', e.target.value)}
                    placeholder="e.g. vone_wh_verify_token"
                  />

                  <Input
                    label="Meta Graph API Version"
                    value={apiKeys.meta_api_version}
                    onChange={(e) => handleApiKeyChange('meta_api_version', e.target.value)}
                    placeholder="v20.0"
                  />

                  {/* Webhook URL Helper */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Platform Webhook Callback URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        readOnly
                        value={`${window.location.origin}/api/webhooks/whatsapp`}
                        className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300 font-mono"
                      />
                      <button
                        type="button"
                        onClick={copyWebhookUrl}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-md border border-slate-700 whitespace-nowrap"
                      >
                        {copiedWebhook ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Section 2: AI Engine API Keys */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🤖</span>
                <h2 className="text-lg font-bold text-white">AI Engine Keys (Groq / OpenAI)</h2>
                {testResults?.groq && renderStatusBadge(testResults.groq)}
              </div>
            </div>
            
            <Card>
              <div className="p-2 space-y-4">
                <p className="text-xs text-slate-400">
                  Global API keys used to power the AI Auto-Reply & Bot Chat agent for tenants.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Groq API Key (Fast LLaMA-3 Engine)
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.groq_api_key ? 'text' : 'password'}
                        value={apiKeys.groq_api_key}
                        onChange={(e) => handleApiKeyChange('groq_api_key', e.target.value)}
                        placeholder="gsk_..."
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('groq_api_key')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.groq_api_key ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      OpenAI API Key (Optional / GPT-4o)
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.openai_api_key ? 'text' : 'password'}
                        value={apiKeys.openai_api_key}
                        onChange={(e) => handleApiKeyChange('openai_api_key', e.target.value)}
                        placeholder="sk-..."
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('openai_api_key')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.openai_api_key ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Section 3: Payment Gateways (Razorpay & Stripe) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">💳</span>
                <h2 className="text-lg font-bold text-white">Payment Gateway Keys (Razorpay & Stripe)</h2>
                {testResults?.razorpay && renderStatusBadge(testResults.razorpay)}
              </div>
            </div>
            
            <Card>
              <div className="p-2 space-y-4">
                <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">
                  Razorpay Credentials (India / Global INR)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Razorpay Key ID"
                    value={apiKeys.razorpay_key_id}
                    onChange={(e) => handleApiKeyChange('razorpay_key_id', e.target.value)}
                    placeholder="rzp_live_..."
                  />

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Razorpay Key Secret
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.razorpay_key_secret ? 'text' : 'password'}
                        value={apiKeys.razorpay_key_secret}
                        onChange={(e) => handleApiKeyChange('razorpay_key_secret', e.target.value)}
                        placeholder="Secret key"
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('razorpay_key_secret')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.razorpay_key_secret ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <Input
                    label="Razorpay Webhook Secret"
                    value={apiKeys.razorpay_webhook_secret}
                    onChange={(e) => handleApiKeyChange('razorpay_webhook_secret', e.target.value)}
                    placeholder="Webhook secret"
                  />
                </div>

                <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider pt-3 border-t border-slate-800">
                  Stripe Credentials (International USD/EUR)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Stripe Public Key"
                    value={apiKeys.stripe_public_key}
                    onChange={(e) => handleApiKeyChange('stripe_public_key', e.target.value)}
                    placeholder="pk_live_..."
                  />

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Stripe Secret Key
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.stripe_secret_key ? 'text' : 'password'}
                        value={apiKeys.stripe_secret_key}
                        onChange={(e) => handleApiKeyChange('stripe_secret_key', e.target.value)}
                        placeholder="sk_live_..."
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('stripe_secret_key')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.stripe_secret_key ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Section 4: Email / SMTP Configuration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">✉️</span>
                <h2 className="text-lg font-bold text-white">Platform Email & SMTP Configuration</h2>
                {testResults?.smtp && renderStatusBadge(testResults.smtp)}
              </div>
            </div>
            
            <Card>
              <div className="p-2 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="SMTP Host"
                    value={apiKeys.smtp_host}
                    onChange={(e) => handleApiKeyChange('smtp_host', e.target.value)}
                    placeholder="smtp.gmail.com"
                  />
                  <Input
                    label="SMTP Port"
                    value={apiKeys.smtp_port}
                    onChange={(e) => handleApiKeyChange('smtp_port', e.target.value)}
                    placeholder="587"
                  />
                  <Input
                    label="Sender Display Name"
                    value={apiKeys.smtp_from_name}
                    onChange={(e) => handleApiKeyChange('smtp_from_name', e.target.value)}
                    placeholder="V ONE DIGITALS"
                  />
                  <Input
                    label="SMTP Username / Email"
                    value={apiKeys.smtp_username}
                    onChange={(e) => handleApiKeyChange('smtp_username', e.target.value)}
                    placeholder="notifications@domain.com"
                  />
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      SMTP App Password
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets.smtp_password ? 'text' : 'password'}
                        value={apiKeys.smtp_password}
                        onChange={(e) => handleApiKeyChange('smtp_password', e.target.value)}
                        placeholder="App password"
                        className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 pr-16 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSecret('smtp_password')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-200 px-1.5 py-0.5"
                      >
                        {showSecrets.smtp_password ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: META RATES & MARKUP */}
      {activeTab === 'rates' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xl">💰</span>
              <h2 className="text-lg font-bold text-white">Meta WhatsApp Conversation Rates & Client Markup</h2>
            </div>
            
            <Card>
              <div className="p-2 space-y-6">
                <div className="rounded-md bg-slate-950 p-4 border border-slate-800 flex items-start gap-3">
                  <span className="text-lg text-red-500 mt-0.5 flex-shrink-0">⚡</span>
                  <div className="text-sm text-slate-200">
                    <p className="font-semibold text-white">Super Admin Conversation Rate Engine</p>
                    <p className="mt-0.5 text-slate-400">
                      Update the baseline Meta conversation charges and platform markup %. The effective rate shown below is what client tenants will be billed per 24-hour conversation window.
                    </p>
                  </div>
                </div>

                {/* Currency & Markup */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Billing Currency
                    </label>
                    <select
                      value={rates.currency}
                      onChange={(e) => handleMetaRateChange('currency', e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 px-3 py-2 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.symbol})
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-slate-400">Base currency used for rate calculation & invoices.</p>
                  </div>

                  <div>
                    <Input
                      label="Platform Markup Percentage (%)"
                      type="number"
                      step="0.1"
                      min={0}
                      value={rates.markup_percent}
                      onChange={(e) => handleMetaRateChange('markup_percent', parseFloat(e.target.value) || 0)}
                      placeholder="e.g. 15"
                    />
                    <p className="mt-1 text-xs text-slate-400">
                      Profit margin added on top of Meta baseline rates (e.g. 15% margin).
                    </p>
                  </div>
                </div>

                {/* Baseline Meta Conversation Rates */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-3">
                    Meta Baseline Rates (per 24-hour conversation)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-xs font-semibold text-slate-400 uppercase">Marketing</div>
                      <div className="mt-2">
                        <Input
                          label=""
                          type="number"
                          step="0.001"
                          min={0}
                          value={rates.marketing_rate}
                          onChange={(e) => handleMetaRateChange('marketing_rate', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="mt-1 text-xs text-slate-400">Broadcasts & Promos</div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-xs font-semibold text-slate-400 uppercase">Utility</div>
                      <div className="mt-2">
                        <Input
                          label=""
                          type="number"
                          step="0.001"
                          min={0}
                          value={rates.utility_rate}
                          onChange={(e) => handleMetaRateChange('utility_rate', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="mt-1 text-xs text-slate-400">Order & Account alerts</div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-xs font-semibold text-slate-400 uppercase">Authentication (OTP)</div>
                      <div className="mt-2">
                        <Input
                          label=""
                          type="number"
                          step="0.001"
                          min={0}
                          value={rates.auth_rate}
                          onChange={(e) => handleMetaRateChange('auth_rate', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="mt-1 text-xs text-slate-400">2FA & verification codes</div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-xs font-semibold text-slate-400 uppercase">Service</div>
                      <div className="mt-2">
                        <Input
                          label=""
                          type="number"
                          step="0.001"
                          min={0}
                          value={rates.service_rate}
                          onChange={(e) => handleMetaRateChange('service_rate', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="mt-1 text-xs text-slate-400">User-initiated support chats</div>
                    </div>
                  </div>
                </div>

                {/* Free Tier Allowance */}
                <div className="border-t border-slate-800 pt-4">
                  <div className="max-w-xs">
                    <Input
                      label="Free Service Conversations / Month (Meta Tier Allowance)"
                      type="number"
                      min={0}
                      value={rates.free_service_conversations}
                      onChange={(e) => handleMetaRateChange('free_service_conversations', parseInt(e.target.value) || 0)}
                    />
                    <p className="mt-1 text-xs text-slate-400">Default Meta allocation: 1,000 free service conversations per month.</p>
                  </div>
                </div>

                {/* Effective Client Rates Preview Table */}
                <div className="rounded-xl border border-red-950/80 bg-gradient-to-br from-slate-950 via-slate-900 to-red-950/30 p-3 sm:p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-red-400 font-bold">🧮</span>
                    <h4 className="text-xs sm:text-sm font-bold text-white">
                      Live Effective Rates Preview (Billed to Client Tenants)
                    </h4>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    <div className="bg-slate-950 rounded-lg p-2.5 sm:p-3 border border-slate-800 shadow-sm text-center">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-400 block truncate">Marketing</span>
                      <span className="text-base sm:text-lg font-bold text-white block">
                        {sym}{effectiveRates.marketing}
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-red-400 block font-medium">
                        +{rates.markup_percent}% markup
                      </span>
                    </div>

                    <div className="bg-slate-950 rounded-lg p-2.5 sm:p-3 border border-slate-800 shadow-sm text-center">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-400 block truncate">Utility</span>
                      <span className="text-base sm:text-lg font-bold text-white block">
                        {sym}{effectiveRates.utility}
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-red-400 block font-medium">
                        +{rates.markup_percent}% markup
                      </span>
                    </div>

                    <div className="bg-slate-950 rounded-lg p-2.5 sm:p-3 border border-slate-800 shadow-sm text-center">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-400 block truncate">Authentication</span>
                      <span className="text-base sm:text-lg font-bold text-white block">
                        {sym}{effectiveRates.auth}
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-red-400 block font-medium">
                        +{rates.markup_percent}% markup
                      </span>
                    </div>

                    <div className="bg-slate-950 rounded-lg p-2.5 sm:p-3 border border-slate-800 shadow-sm text-center">
                      <span className="text-[11px] sm:text-xs font-medium text-slate-400 block truncate">Service</span>
                      <span className="text-base sm:text-lg font-bold text-white block">
                        {sym}{effectiveRates.service}
                      </span>
                      <span className="text-[10px] sm:text-[11px] text-red-400 block font-medium">
                        +{rates.markup_percent}% markup
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: IDENTITY & BRANDING */}
      {activeTab === 'branding' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏢</span>
            <h2 className="text-lg font-bold text-white">Platform Identity & Trials</h2>
          </div>

          <Card>
            <div className="p-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Application Name"
                  value={settings.app_name}
                  onChange={(e) => handleChange('app_name', e.target.value)}
                />
                <Input
                  label="Support Contact Email"
                  type="email"
                  value={settings.support_email}
                  onChange={(e) => handleChange('support_email', e.target.value)}
                />
              </div>
              <div className="max-w-xs">
                <Input
                  label="Free Trial Duration (days)"
                  type="number"
                  min={0}
                  value={settings.trial_days}
                  onChange={(e) => handleChange('trial_days', Number(e.target.value))}
                />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: ABUSE THRESHOLDS */}
      {activeTab === 'abuse' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">🛡️</span>
            <h2 className="text-lg font-bold text-white">Abuse Detection Thresholds</h2>
          </div>

          <Card>
            <div className="p-2 space-y-4">
              <p className="text-xs text-slate-400">
                Trigger automatic tenant health flags based on messages sent per minute threshold.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Warning Threshold (msgs/min)"
                  type="number"
                  min={0}
                  value={settings.abuse_thresholds?.warning ?? 20}
                  onChange={(e) => handleThresholdChange('warning', Number(e.target.value))}
                />
                <Input
                  label="High Risk Threshold (msgs/min)"
                  type="number"
                  min={0}
                  value={settings.abuse_thresholds?.high ?? 50}
                  onChange={(e) => handleThresholdChange('high', Number(e.target.value))}
                />
                <Input
                  label="Critical Action Threshold (msgs/min)"
                  type="number"
                  min={0}
                  value={settings.abuse_thresholds?.critical ?? 80}
                  onChange={(e) => handleThresholdChange('critical', Number(e.target.value))}
                />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Bottom Save Action */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-4 border-t border-slate-800">
        <button
          type="button"
          onClick={handleTestApiKeys}
          disabled={testingKeys}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-950/60 text-red-300 border border-red-800/80 hover:bg-red-900/50 transition-colors shadow-sm disabled:opacity-50"
        >
          {testingKeys ? <Spinner size="sm" /> : <span>⚡</span>}
          <span>{testingKeys ? 'Testing...' : 'Test Real API Keys Live'}</span>
        </button>
        <Button type="submit" size="sm" loading={saving} className="w-full sm:w-auto justify-center">
          Save All Settings
        </Button>
      </div>
    </form>
  );
}
