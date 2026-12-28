import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';

interface ComplianceSettings {
  opt_in_policy: string;
  data_retention_days: number;
  export_policy: string;
}

const REGION_OPTIONS = [
  { value: 'global', label: 'Global' },
  { value: 'eu', label: 'European Union (GDPR)' },
  { value: 'in', label: 'India' },
  { value: 'us', label: 'United States' },
  { value: 'br', label: 'Brazil' },
];

export default function Compliance() {
  const [settings, setSettings] = useState<ComplianceSettings>({
    opt_in_policy: '',
    data_retention_days: 90,
    export_policy: 'manual',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [region, setRegion] = useState('global');

  useEffect(() => {
    tenantWebApi
      .get<ComplianceSettings>('/settings/compliance')
      .then((res) => setSettings(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await tenantWebApi.put('/settings/compliance', settings);
      setSuccess('Compliance settings saved successfully.');
    } catch {
      setError('Failed to save compliance settings.');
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
      <div className="flex items-center gap-3">
        <Link to="/settings" className="text-gray-400 hover:text-gray-600">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-100">Compliance Settings</h1>
      </div>

      {/* Info Box */}
      <div className="rounded-lg border border-amber-800/80 bg-amber-950/40 px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="text-amber-400 text-lg">⚠</span>
          <div>
            <div className="text-sm font-semibold text-amber-300">WhatsApp Business Policy</div>
            <ul className="mt-1 space-y-1 text-xs text-amber-400">
              <li>• <strong>24-hour window:</strong> Customer service windows last 24 hours from the last customer message. After this, only pre-approved templates can be sent.</li>
              <li>• <strong>Opt-in required:</strong> Users must explicitly opt in to receive messages. Bulk unsolicited messaging violates WhatsApp policy.</li>
              <li>• <strong>Data minimization:</strong> Only collect and retain data necessary for the service.</li>
            </ul>
          </div>
        </div>
      </div>

      <Card title="Data & Privacy">
        <div className="space-y-5">
          <div className="w-full">
            <label className="mb-1 block text-sm font-medium text-slate-300">Opt-In Policy</label>
            <textarea
              value={settings.opt_in_policy}
              onChange={(e) => setSettings((prev) => ({ ...prev, opt_in_policy: e.target.value }))}
              rows={4}
              className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Describe your opt-in policy: how users consent to receive WhatsApp messages..."
            />
          </div>

          <Input
            label="Data Retention (Days)"
            type="number"
            value={settings.data_retention_days}
            onChange={(e) => setSettings((prev) => ({ ...prev, data_retention_days: Number(e.target.value) }))}
            min={30}
            max={365}
            hint="Contacts and messages older than this will be automatically purged"
          />

          <Select
            label="Data Export Policy"
            value={settings.export_policy}
            onChange={(e) => setSettings((prev) => ({ ...prev, export_policy: e.target.value }))}
            options={[
              { value: 'manual', label: 'Manual export only (admin triggered)' },
              { value: 'self_service', label: 'Self-service export (agents can export)' },
              { value: 'disabled', label: 'Export disabled' },
            ]}
          />

          <Select
            label="Region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            options={REGION_OPTIONS}
            hint="Affects default compliance settings"
          />
        </div>
      </Card>

      {error && <div className="rounded-md bg-red-950/60 border border-red-800/80 px-3 py-2 text-sm text-red-300">{error}</div>}
      {success && <div className="rounded-md bg-emerald-950/60 border border-emerald-800/80 px-3 py-2 text-sm text-emerald-300">{success}</div>}

      <div className="flex justify-end">
        <Button onClick={handleSave} loading={saving} className="bg-red-600 hover:bg-red-700 text-white font-semibold">Save Compliance Settings</Button>
      </div>
    </div>
  );
}
