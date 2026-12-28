import { useState, useEffect } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Toggle } from '@/shared/components/ui/Toggle';
import { Spinner } from '@/shared/components/ui/Spinner';

interface FeatureFlag {
  id: number;
  key?: string;
  name: string;
  description: string;
  is_global: boolean;
  enabled_by_default: boolean;
}

export default function FeatureFlags() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchFlags = () => {
    setLoading(true);
    adminApi
      .get<{ data: FeatureFlag[] }>('/feature-flags')
      .then((res) => {
        const raw = res.data?.data ?? [];
        setFlags(raw.map((f) => ({ ...f, key: f.key ?? f.name })));
      })
      .catch(() => setFlags([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchFlags();
  }, []);

  const handleToggle = async (flag: FeatureFlag) => {
    setUpdatingId(flag.id);
    const nextState = !flag.enabled_by_default;

    // Optimistic UI update
    setFlags((prev) =>
      prev.map((f) => (f.id === flag.id ? { ...f, enabled_by_default: nextState } : f))
    );

    try {
      await adminApi.put(`/feature-flags/${flag.id}`, { enabled_by_default: nextState });
      setMessage({
        text: `Feature "${flag.name}" is now ${nextState ? 'enabled' : 'disabled'} across the platform.`,
        type: 'success',
      });
    } catch (err: any) {
      // Rollback on error
      setFlags((prev) =>
        prev.map((f) => (f.id === flag.id ? { ...f, enabled_by_default: !nextState } : f))
      );
      setMessage({ text: err?.response?.data?.message || 'Failed to update feature flag.', type: 'error' });
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`p-3 rounded-lg text-sm flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80'
              : 'bg-red-950/60 text-red-300 border border-red-800/80'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="text-xs font-semibold ml-3 hover:opacity-75">
            Dismiss
          </button>
        </div>
      )}

      <div>
        <h1 className="text-xl font-bold text-slate-100">Feature Flags & Module Controls</h1>
        <p className="mt-1 text-sm text-slate-400">
          Control feature availability globally across all workspaces and plans in real time.
        </p>
      </div>

      {!flags.length ? (
        <Card>
          <div className="p-8 text-center text-slate-500">No feature flags registered.</div>
        </Card>
      ) : (
        <Card padding={false}>
          <ul className="divide-y divide-slate-800">
            {flags.map((flag) => (
              <li key={flag.id} className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-800/40 transition-colors">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-100">{flag.name}</span>
                    <Badge color={flag.is_global ? 'trial' : 'pending'}>
                      {flag.is_global ? 'Global Platform' : 'Plan Controlled'}
                    </Badge>
                    <span className="text-xs font-mono text-slate-500">({flag.key})</span>
                  </div>
                  {flag.description && (
                    <p className="mt-1 text-sm text-slate-400">{flag.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-xs font-semibold ${flag.enabled_by_default ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {flag.enabled_by_default ? 'Active' : 'Disabled'}
                  </span>
                  <Toggle
                    checked={flag.enabled_by_default}
                    onChange={() => handleToggle(flag)}
                    disabled={updatingId === flag.id}
                    label={flag.name}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
