import { useState, useEffect, FormEvent } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Textarea } from '@/shared/components/ui/Textarea';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatCurrency } from '@/shared/utils/formatters';

export interface Plan {
  id: number;
  name: string;
  slug: string;
  description?: string;
  badge?: string;
  cta_text?: string;
  price: number;
  price_monthly: number;
  price_yearly: number;
  message_quota: number;
  max_agents?: number;
  max_waba?: number;
  max_contacts?: number;
  max_campaigns?: number;
  sort_order?: number;
  features: string[];
  is_active: boolean;
  billing_period?: string;
}

const FEATURE_NAME_MAP: Record<string, string> = {
  broadcast: 'Broadcast Campaigns & Bulk Messaging',
  templates: 'Official Meta Template Approval & Sync',
  flows: 'Visual Drag & Drop Flow Builder',
  ai_agent: '⚡ Smart AI Auto-Responder (24/7)',
  catalog: 'WhatsApp Product Catalog & Cart',
  analytics: 'Advanced Analytics & Delivery Reports',
  team: 'Multi-Agent Shared Inbox & Routing',
  api: 'Dedicated Webhooks & REST API Access',
};

const emptyForm = {
  name: '',
  slug: '',
  description: '',
  badge: '',
  cta_text: '',
  price_monthly: '',
  price_yearly: '',
  message_quota: '',
  max_agents: '',
  max_waba: '',
  max_contacts: '',
  max_campaigns: '',
  sort_order: '0',
  features: '',
  is_active: true,
};

export default function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Plan | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchPlans = () => {
    setLoading(true);
    adminApi
      .get<Plan[]>('/billing/plans')
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        setPlans(data);
      })
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const openCreate = () => {
    setEditingPlan(null);
    setForm({
      ...emptyForm,
      cta_text: 'Start Free Trial',
      sort_order: String(plans.length + 1),
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (plan: Plan) => {
    setEditingPlan(plan);
    setForm({
      name: plan.name || '',
      slug: plan.slug || '',
      description: plan.description || '',
      badge: plan.badge || '',
      cta_text: plan.cta_text || '',
      price_monthly: String(plan.price_monthly ?? plan.price ?? ''),
      price_yearly: plan.price_yearly ? String(plan.price_yearly) : '',
      message_quota: plan.message_quota !== undefined && plan.message_quota !== null ? String(plan.message_quota) : '',
      max_agents: plan.max_agents !== undefined && plan.max_agents !== null ? String(plan.max_agents) : '',
      max_waba: plan.max_waba !== undefined && plan.max_waba !== null ? String(plan.max_waba) : '',
      max_contacts: plan.max_contacts !== undefined && plan.max_contacts !== null ? String(plan.max_contacts) : '',
      max_campaigns: plan.max_campaigns !== undefined && plan.max_campaigns !== null ? String(plan.max_campaigns) : '',
      sort_order: String(plan.sort_order ?? 0),
      features: (plan.features ?? []).join('\n'),
      is_active: plan.is_active,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price_monthly) {
      setError('Plan name and monthly price are required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: form.description.trim() || null,
        badge: form.badge.trim() || null,
        cta_text: form.cta_text.trim() || null,
        price_monthly: parseFloat(form.price_monthly),
        price_yearly: form.price_yearly ? parseFloat(form.price_yearly) : null,
        message_quota: form.message_quota !== '' ? parseInt(form.message_quota) : null,
        max_agents: form.max_agents !== '' ? parseInt(form.max_agents) : null,
        max_waba: form.max_waba !== '' ? parseInt(form.max_waba) : null,
        max_contacts: form.max_contacts !== '' ? parseInt(form.max_contacts) : null,
        max_campaigns: form.max_campaigns !== '' ? parseInt(form.max_campaigns) : null,
        sort_order: form.sort_order !== '' ? parseInt(form.sort_order) : 0,
        features: form.features
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean),
        is_active: Boolean(form.is_active),
      };

      if (editingPlan) {
        await adminApi.put(`/billing/plans/${editingPlan.id}`, payload);
        setSuccessMsg(`Plan "${payload.name}" updated successfully! Changes are live.`);
      } else {
        await adminApi.post('/billing/plans', payload);
        setSuccessMsg(`Plan "${payload.name}" created successfully!`);
      }
      setModalOpen(false);
      fetchPlans();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (plan: Plan) => {
    setTogglingId(plan.id);
    try {
      await adminApi.put(`/billing/plans/${plan.id}`, {
        is_active: !plan.is_active,
      });
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, is_active: !p.is_active } : p))
      );
      setSuccessMsg(`Plan "${plan.name}" is now ${!plan.is_active ? 'active' : 'inactive'}.`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Failed to update plan status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/billing/plans/${deleteTarget.id}`);
      setPlans((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setSuccessMsg(`Plan "${deleteTarget.name}" deleted.`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Failed to delete plan.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  // Helper presets to quickly fill form
  const applyPreset = (type: 'starter' | 'pro' | 'enterprise') => {
    if (type === 'starter') {
      setForm({
        name: 'Starter',
        slug: 'starter',
        description: 'Perfect for small businesses starting with WhatsApp marketing.',
        badge: '',
        cta_text: 'Start Free Trial',
        price_monthly: '999',
        price_yearly: '9990',
        message_quota: '2000',
        max_agents: '2',
        max_waba: '1',
        max_contacts: '5000',
        max_campaigns: '10',
        sort_order: '1',
        features: [
          '1 Official WhatsApp Business Number',
          'Up to 2,000 Messages / mo',
          'Shared Team Inbox (2 Agents)',
          'Meta Template Manager',
          'Basic Broadcast Campaigns',
          'Standard Support',
        ].join('\n'),
        is_active: true,
      });
    } else if (type === 'pro') {
      setForm({
        name: 'Professional',
        slug: 'professional',
        description: 'For growing businesses requiring AI automation and higher volumes.',
        badge: 'Most Popular',
        cta_text: 'Get Started Now',
        price_monthly: '2499',
        price_yearly: '24990',
        message_quota: '15000',
        max_agents: '5',
        max_waba: '1',
        max_contacts: '50000',
        max_campaigns: '50',
        sort_order: '2',
        features: [
          '1 Official WhatsApp Business Number',
          'Up to 15,000 Messages / mo',
          '5 Team Members / Agents (Shared Inbox)',
          '⚡ Groq AI Agent Auto-Responder',
          'Visual Drag & Drop Flow Builder',
          'Advanced Analytics & Reports',
          'Priority Support',
        ].join('\n'),
        is_active: true,
      });
    } else if (type === 'enterprise') {
      setForm({
        name: 'Enterprise',
        slug: 'enterprise',
        description: 'High-volume businesses needing custom integrations and dedicated support.',
        badge: '',
        cta_text: 'Contact Sales',
        price_monthly: '5999',
        price_yearly: '59990',
        message_quota: '-1',
        max_agents: '-1',
        max_waba: '1',
        max_contacts: '-1',
        max_campaigns: '-1',
        sort_order: '3',
        features: [
          'Dedicated Official WhatsApp Number Setup',
          'Unlimited Message Throughput',
          'Unlimited Team Agents',
          'Custom AI Agent Training',
          'Dedicated Webhook & API Access',
          'Custom Integrations (CRM / ERP)',
          'Dedicated Account Manager',
        ].join('\n'),
        is_active: true,
      });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 gap-3">
        <Spinner size="lg" />
        <span className="text-sm font-medium text-slate-500 animate-pulse">Loading billing plans...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-red-950/50 border border-slate-800 p-5 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-3xl space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-300 border border-red-500/30">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
              Live Dynamic Pricing &amp; Meta Quotas
            </div>
            <h1 className="text-xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              Choose the Plan That Fits Your Scale
            </h1>
            <p className="text-xs sm:text-base text-slate-300 leading-relaxed">
              All plans include official Meta Cloud API connectivity and unlimited contacts. Any edits made here reflect live across the landing page and tenant dashboards.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors whitespace-nowrap"
              onClick={fetchPlans}
            >
              🔄 Refresh
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 transition-colors whitespace-nowrap cursor-pointer"
              onClick={openCreate}
            >
              + Add Plan
            </button>
          </div>
        </div>

        {/* Decorative background blur shapes */}
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 left-1/3 w-64 h-64 bg-red-900/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/80 px-4 py-3 text-sm font-medium text-emerald-300 flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-emerald-400 text-lg">✓</span>
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-400 hover:text-white font-bold">✕</button>
        </div>
      )}

      {error && !modalOpen && (
        <div className="rounded-xl border border-red-800/80 bg-red-950/80 px-4 py-3 text-sm font-medium text-red-300 flex items-center justify-between shadow-sm">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-400 hover:text-white font-bold">✕</button>
        </div>
      )}

      {/* Plans Grid */}
      {!plans.length ? (
        <Card className="p-12 text-center">
          <EmptyState
            title="No billing plans found"
            description="Create your first billing plan or seed default Starter, Professional, and Enterprise packages."
            action={
              <div className="flex gap-3 justify-center mt-4">
                <Button onClick={() => { openCreate(); applyPreset('starter'); }}>Load Starter</Button>
                <Button onClick={() => { openCreate(); applyPreset('pro'); }}>Load Pro</Button>
                <Button onClick={() => { openCreate(); applyPreset('enterprise'); }}>Load Enterprise</Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
          {plans.map((plan) => {
            const isPopular =
              Boolean(plan.badge && plan.badge.toLowerCase().includes('popular')) ||
              /professional|popular|growth/i.test(plan.slug || '');
            const inactive = !plan.is_active;
            const badgeLabel = plan.badge || (isPopular ? 'Most Popular' : null);
            const ctaLabel =
              plan.cta_text ||
              (plan.slug?.includes('enterprise')
                ? 'Contact Sales'
                : plan.slug?.includes('professional')
                ? 'Get Started Now'
                : 'Start Free Trial');

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-2xl sm:rounded-3xl p-4 sm:p-8 transition-all duration-300 ${
                  inactive
                    ? 'bg-slate-900/50 border-2 border-dashed border-slate-800 opacity-60 text-slate-400'
                    : isPopular
                    ? 'bg-slate-900 text-white shadow-2xl border-2 border-red-500 scale-[1.02] z-10'
                    : 'bg-slate-900/90 text-white border border-slate-800 shadow-md hover:border-slate-700'
                }`}
              >
                {/* Badge on Top */}
                {badgeLabel && !inactive && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-red-600 px-4 py-1 text-xs font-black uppercase tracking-wider text-white shadow-md">
                    {badgeLabel}
                  </span>
                )}

                {inactive && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-white shadow">
                    Inactive (Hidden on Store)
                  </span>
                )}

                <div>
                  {/* Plan Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-white">
                        {plan.name}
                      </h3>
                      <p className="mt-1.5 min-h-[44px] text-xs sm:text-sm leading-relaxed text-slate-400">
                        {plan.description || 'Enterprise-grade WhatsApp automation and messaging suite.'}
                      </p>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mt-4 sm:mt-6 flex items-baseline gap-1.5">
                    <span className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                      {formatCurrency(plan.price_monthly ?? plan.price)}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-400">
                      /month
                    </span>
                  </div>
                  {plan.price_yearly > 0 && (
                    <div className="mt-1 text-xs font-medium text-red-400">
                      {formatCurrency(plan.price_yearly)} / year (Save 17%)
                    </div>
                  )}

                  {/* Limits Summary Chips */}
                  <div className="mt-6 flex flex-wrap gap-1.5">
                    <span className="rounded-lg px-2.5 py-1 text-xs font-semibold bg-slate-950 text-slate-200 border border-slate-800">
                      💬 {plan.message_quota && plan.message_quota > 0 ? `${plan.message_quota.toLocaleString('en-IN')} Msgs` : 'Unlimited Msgs'}
                    </span>
                    <span className="rounded-lg px-2.5 py-1 text-xs font-semibold bg-slate-950 text-slate-200 border border-slate-800">
                      👥 {plan.max_agents && plan.max_agents > 0 ? `${plan.max_agents} Agent${plan.max_agents === 1 ? '' : 's'}` : 'Unlimited Agents'}
                    </span>
                    <span className="rounded-lg px-2.5 py-1 text-xs font-semibold bg-slate-950 text-slate-200 border border-slate-800">
                      📱 {plan.max_waba && plan.max_waba > 0 ? `${plan.max_waba} Number${plan.max_waba === 1 ? '' : 's'}` : 'Unlimited Numbers'}
                    </span>
                  </div>

                  {/* Features List */}
                  <ul className="mt-6 space-y-3 text-sm">
                    {(plan.features?.length ? plan.features : []).map((feature, fi) => {
                      const displayLabel = FEATURE_NAME_MAP[feature.trim().toLowerCase()] || feature;
                      const isAiFeature = displayLabel.includes('AI') || displayLabel.includes('⚡');
                      return (
                        <li key={fi} className="flex items-start gap-2.5">
                          <span className="mt-0.5 text-base font-bold shrink-0 text-red-500">
                            ✓
                          </span>
                          <span className={`${
                            isAiFeature
                               ? 'font-bold text-amber-400'
                              : 'text-slate-300'
                          }`}>
                            {displayLabel}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Card CTA & Admin Controls */}
                <div className="mt-8 pt-6 border-t border-slate-800 space-y-4">
                  {/* Public CTA Button Preview */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                      Client CTA Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer ${
                        isPopular && !inactive
                          ? 'bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/30'
                          : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
                      }`}
                    >
                      {ctaLabel}
                    </button>
                  </div>

                  {/* SuperAdmin Management Toolbar */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(plan)}
                        disabled={togglingId === plan.id}
                        className={`text-xs font-semibold px-2 py-1 rounded-md transition-colors cursor-pointer ${
                          plan.is_active
                            ? 'bg-red-950/80 text-red-400 hover:bg-red-900/60 border border-red-800/60'
                            : 'bg-slate-800 text-slate-400 hover:bg-slate-750 border border-slate-700'
                        }`}
                        title="Click to toggle active status"
                      >
                        {togglingId === plan.id ? 'Saving...' : plan.is_active ? '● Active' : '○ Inactive'}
                      </button>
                      <span className="text-xs text-slate-400 font-mono">slug: {plan.slug}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openEdit(plan)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setDeleteTarget(plan)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit / Create Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Create New Billing Plan'}
        size="lg"
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 self-center">Presets:</span>
              <button
                type="button"
                onClick={() => applyPreset('starter')}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Starter
              </button>
              <button
                type="button"
                onClick={() => applyPreset('pro')}
                className="text-xs font-medium text-emerald-600 hover:underline"
              >
                Professional
              </button>
              <button
                type="button"
                onClick={() => applyPreset('enterprise')}
                className="text-xs font-medium text-purple-600 hover:underline"
              >
                Enterprise
              </button>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:gap-2 gap-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button onClick={handleSubmit} loading={saving} className="w-full sm:w-auto">
                {editingPlan ? 'Save & Publish Live' : 'Create Plan'}
              </Button>
            </div>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5 max-h-[72vh] overflow-y-auto pr-1">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Core Info */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b pb-1">
              1. General Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Plan Name *"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Starter, Professional, Enterprise"
                required
              />
              <Input
                label="Slug (Unique Identifier)"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="e.g. starter, professional, enterprise"
              />
            </div>

            <Textarea
              label="Tagline / Subtitle Description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="e.g. Perfect for small businesses starting with WhatsApp marketing."
              rows={2}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Highlight Badge (Optional)"
                value={form.badge}
                onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
                placeholder="e.g. Most Popular, Best Value"
              />
              <Input
                label="CTA Button Text"
                value={form.cta_text}
                onChange={(e) => setForm((f) => ({ ...f, cta_text: e.target.value }))}
                placeholder="e.g. Start Free Trial, Get Started Now"
              />
              <Input
                label="Sort Order"
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
                placeholder="1"
              />
            </div>
          </div>

          {/* Pricing */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b pb-1">
              2. Pricing (INR ₹)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Monthly Price (₹) *"
                type="number"
                value={form.price_monthly}
                onChange={(e) => setForm((f) => ({ ...f, price_monthly: e.target.value }))}
                placeholder="999"
                required
              />
              <Input
                label="Yearly Price (₹) (Optional)"
                type="number"
                value={form.price_yearly}
                onChange={(e) => setForm((f) => ({ ...f, price_yearly: e.target.value }))}
                placeholder="9990"
              />
            </div>
          </div>

          {/* Quotas & Limits */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b pb-1">
              3. Meta Limits & Quotas (-1 for Unlimited)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Input
                label="Message Quota / mo"
                type="number"
                value={form.message_quota}
                onChange={(e) => setForm((f) => ({ ...f, message_quota: e.target.value }))}
                placeholder="2000 (-1 = inf)"
              />
              <Input
                label="Max Team Agents"
                type="number"
                value={form.max_agents}
                onChange={(e) => setForm((f) => ({ ...f, max_agents: e.target.value }))}
                placeholder="2 (-1 = inf)"
              />
              <Input
                label="Max WABA Numbers"
                type="number"
                value={form.max_waba}
                onChange={(e) => setForm((f) => ({ ...f, max_waba: e.target.value }))}
                placeholder="1 (-1 = inf)"
              />
              <Input
                label="Max Contacts"
                type="number"
                value={form.max_contacts}
                onChange={(e) => setForm((f) => ({ ...f, max_contacts: e.target.value }))}
                placeholder="5000 (-1 = inf)"
              />
            </div>
          </div>

          {/* Features */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b pb-1">
              4. Features Checklist (One item per line)
            </h4>
            <Textarea
              label="Features (will be rendered with green checkmarks ✓)"
              value={form.features}
              onChange={(e) => setForm((f) => ({ ...f, features: e.target.value }))}
              placeholder={`1 WhatsApp Phone Number\nUp to 2,000 Messages / mo\nShared Team Inbox (2 Agents)\nMeta Template Manager\nBasic Broadcast Campaigns\nStandard Support`}
              rows={6}
            />
          </div>

          {/* Active Status */}
          <div className="pt-2 flex items-center justify-between rounded-xl bg-slate-950 p-4 border border-slate-800">
            <div>
              <span className="font-bold text-sm text-white block">Plan Active & Published</span>
              <span className="text-xs text-slate-400">Active plans are visible to new signups and tenant upgrades.</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-700 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
            </label>
          </div>
        </form>
      </Modal>

      {/* Delete Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete Plan: ${deleteTarget?.name}?`}
        message={`Are you sure you want to permanently delete the "${deleteTarget?.name}" plan? Existing tenants on this plan will not be deleted, but no new customers can subscribe to it.`}
        confirmText={deleting ? 'Deleting...' : 'Delete Plan'}
        danger
      />
    </div>
  );
}
