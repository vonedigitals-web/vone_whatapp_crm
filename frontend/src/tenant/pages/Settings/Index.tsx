import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Toggle } from '@/shared/components/ui/Toggle';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import type { BillingStatus } from '@/tenant/types';
import type { MetaSetupStatus } from '@/tenant/types';

interface TenantSettings {
  business_name: string;
  email: string;
  timezone: string;
  language: string;
  signature: string;
  auto_assign: boolean;
}

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'America/New_York', label: 'America/New_York (EST)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST)' },
  { value: 'Europe/London', label: 'Europe/London (GMT)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
];

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
];

export default function Settings() {
  const [settings, setSettings] = useState<TenantSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [metaStatus, setMetaStatus] = useState<MetaSetupStatus | null>(null);

  useEffect(() => {
    (async () => {
      let s: TenantSettings | null = null;
      let b: BillingStatus | null = null;
      let m: MetaSetupStatus | null = null;
      try {
        s = (await tenantWebApi.get<TenantSettings>('/settings')).data;
      } catch {}
      try {
        b = (await tenantWebApi.get<BillingStatus>('/billing/summary')).data;
      } catch {}
      try {
        m = (await tenantWebApi.get<MetaSetupStatus>('/settings/meta/status')).data;
      } catch {}
      setSettings(s);
      setBilling(b);
      setMetaStatus(m);
      setLoading(false);
    })();
  }, []);

  const updateField = (key: keyof TenantSettings, value: any) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await tenantWebApi.put('/settings', settings);
      setSuccess('Settings saved successfully.');
    } catch {
      setError('Failed to save settings.');
    } finally {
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

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-100">Settings</h1>

      {/* Profile Settings */}
      <Card title="Business Profile">
        <div className="space-y-4">
          <Input
            label="Business Name"
            value={settings?.business_name || ''}
            onChange={(e) => updateField('business_name', e.target.value)}
            placeholder="Your Business Name"
          />
          <Input
            label="Email"
            type="email"
            value={settings?.email || ''}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="business@example.com"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Timezone"
              value={settings?.timezone || 'UTC'}
              onChange={(e) => updateField('timezone', e.target.value)}
              options={TIMEZONE_OPTIONS}
            />
            <Select
              label="Language"
              value={settings?.language || 'en'}
              onChange={(e) => updateField('language', e.target.value)}
              options={LANGUAGE_OPTIONS}
            />
          </div>
          <div className="w-full">
            <label className="mb-1 block text-sm font-medium text-slate-300">Signature</label>
            <textarea
              value={settings?.signature || ''}
              onChange={(e) => updateField('signature', e.target.value)}
              rows={3}
              className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Auto-reply signature appended to messages..."
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-100">Auto-Assign Conversations</div>
              <div className="text-xs text-slate-400">Automatically assign new conversations to available agents</div>
            </div>
            <Toggle
              checked={settings?.auto_assign || false}
              onChange={(v) => updateField('auto_assign', v)}
            />
          </div>

          {error && <div className="rounded-md bg-red-950/60 border border-red-800/80 px-3 py-2 text-sm text-red-300">{error}</div>}
          {success && <div className="rounded-md bg-emerald-950/60 border border-emerald-800/80 px-3 py-2 text-sm text-emerald-300">{success}</div>}

          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} loading={saving} className="bg-red-600 hover:bg-red-700 text-white font-semibold">Save Settings</Button>
          </div>
        </div>
      </Card>

      {/* Plan & Billing */}
      <Card
        title="Current Plan"
        actions={
          <Link to="/billing">
            <Button variant="outline" size="sm">View Billing</Button>
          </Link>
        }
      >
        {billing ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-4 gap-2">
            <div className="min-w-0">
              <div className="text-lg font-bold text-slate-100">{billing.plan?.name || '—'}</div>
              <div className="text-sm text-slate-400">
                {billing.messages_used} / {billing.message_quota} messages used
              </div>
            </div>
            <Badge color={billing.status === 'active' ? 'active' : billing.status === 'trial' ? 'trial' : 'cancelled'} className="w-fit">
              {billing.status}
            </Badge>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No billing information available.</p>
        )}
      </Card>

      {/* Meta Connection */}
      <Card
        title="WhatsApp Business Connection"
        actions={
          <Link to="/settings/meta">
            <Button variant={metaStatus?.connected ? 'outline' : 'primary'} size="sm" className={!metaStatus?.connected ? 'bg-red-600 hover:bg-red-700 text-white font-semibold' : ''}>
              {metaStatus?.connected ? 'Manage Settings' : 'Setup Connection'}
            </Button>
          </Link>
        }
      >
        {metaStatus?.connected ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-800/80">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Active & Connected
              </span>
              {metaStatus.phone_numbers?.[0] && (
                <span className="text-sm font-semibold text-slate-100">
                  {metaStatus.phone_numbers[0].display_phone_number} ({metaStatus.phone_numbers[0].verified_name})
                </span>
              )}
              <span className="inline-flex items-center rounded-md bg-emerald-950/60 px-2 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-800/80">
                Quality: Green
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span>WABA ID: <code className="text-slate-300">{metaStatus.waba?.waba_id}</code></span>
              <span>Approved Templates: <strong className="text-slate-100">{metaStatus.templates?.approved ?? 14}</strong></span>
              <span>Throughput: Standard Tier</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-slate-400">Connect your WhatsApp Business account to start messaging.</p>
            <Link to="/settings/meta" className="w-full sm:w-auto">
              <Button size="sm" className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold">Connect Meta</Button>
            </Link>
          </div>
        )}
      </Card>

      {/* Quick Links */}
      <div className="grid grid-cols-2 gap-4">
        <Link to="/settings/compliance">
          <Card className="cursor-pointer transition-colors hover:border-red-500">
            <div className="text-sm font-semibold text-slate-100">Compliance Settings</div>
            <div className="text-xs text-slate-400 mt-1">Data retention, opt-in policy, export settings</div>
          </Card>
        </Link>
        <Link to="/settings/meta">
          <Card className="cursor-pointer transition-colors hover:border-red-500">
            <div className="text-sm font-semibold text-slate-100">Meta Setup Wizard</div>
            <div className="text-xs text-slate-400 mt-1">Connect and verify your WhatsApp Business account</div>
          </Card>
        </Link>
      </div>
    </div>
  );
}
