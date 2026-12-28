import { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';

interface AIConfig {
  is_enabled: boolean;
  system_prompt: string;
  business_context?: string;
  ai_provider?: string;
  model: string;
  max_context_messages?: number;
  auto_handoff_keywords?: string[] | string;
  handoff_message?: string;
  welcome_image_url?: string;
  auto_reply_image_url?: string;
  auto_reply_image_mode?: 'greeting_only' | 'always' | 'never';
  auto_reply_template_id?: number | null;
  temperature?: number;
  max_tokens?: number;
}

interface TemplateOption {
  id: number;
  name: string;
  category: string;
  body_text: string;
  status: string;
}

const PROVIDER_OPTIONS = [
  { value: 'openai', label: 'OpenAI (GPT-4o, GPT-4o Mini)' },
  { value: 'groq', label: '⚡ Ultra-Fast AI (Llama 3.3 70B, Recommended)' },
  { value: 'claude', label: 'Anthropic Claude (Claude 3.5 Sonnet)' },
];

const MODEL_OPTIONS = [
  { value: 'llama-3.3-70b-versatile', label: '⚡ Advanced 70B Versatile (Recommended, Fast & Accurate)' },
  { value: 'gpt-4o-mini', label: 'OpenAI - GPT-4o Mini' },
  { value: 'gpt-4o', label: 'OpenAI - GPT-4o' },
  { value: 'claude-3-5-sonnet', label: 'Anthropic - Claude 3.5 Sonnet' },
];

export default function AIAgent() {
  const [config, setConfig] = useState<AIConfig>({
    is_enabled: true,
    system_prompt: '',
    business_context: '',
    ai_provider: 'groq',
    model: 'llama-3.3-70b-versatile',
    max_context_messages: 8,
    auto_handoff_keywords: ['talk to human', 'human', 'agent', 'support representative'],
    handoff_message: 'Let me connect you with one of our human team members.',
    welcome_image_url: '',
    auto_reply_image_url: '',
    auto_reply_image_mode: 'greeting_only',
    auto_reply_template_id: null,
    temperature: 0.7,
    max_tokens: 400,
  });

  const [templates, setTemplates] = useState<TemplateOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Keywords tag manager
  const [keywordInput, setKeywordInput] = useState('');

  // Live Test Sandbox
  const [testPrompt, setTestPrompt] = useState('Hi! What are your business operating hours and delivery policies?');
  const [testReply, setTestReply] = useState('');
  const [testingAI, setTestingAI] = useState(false);
  const [testError, setTestError] = useState('');
  const [isTestHandoff, setIsTestHandoff] = useState(false);

  useEffect(() => {
    tenantWebApi
      .get<any>('/ai-agent/config')
      .then((res) => {
        const d = res.data;
        if (d) {
          setConfig({
            is_enabled: d.is_enabled ?? true,
            system_prompt: d.system_prompt || '',
            business_context: d.business_context || '',
            ai_provider: d.ai_provider || 'groq',
            model: d.model || 'llama-3.3-70b-versatile',
            max_context_messages: d.max_context_messages || 8,
            auto_handoff_keywords: Array.isArray(d.auto_handoff_keywords)
              ? d.auto_handoff_keywords
              : typeof d.auto_handoff_keywords === 'string'
              ? d.auto_handoff_keywords.split(',').map((k: string) => k.trim())
              : ['talk to human', 'agent', 'human'],
            handoff_message: d.handoff_message || 'Let me connect you with one of our human team members.',
            welcome_image_url: d.welcome_image_url || '',
            auto_reply_image_url: d.auto_reply_image_url || '',
            auto_reply_image_mode: d.auto_reply_image_mode || 'greeting_only',
            auto_reply_template_id: d.auto_reply_template_id || null,
            temperature: d.temperature || 0.7,
            max_tokens: d.max_tokens || 400,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    // Fetch approved templates for fallback template dropdown
    tenantWebApi
      .get<any>('/templates')
      .then((res) => {
        const data = res.data;
        const list = Array.isArray(data) ? data : (data?.data || data?.templates || []);
        setTemplates(
          list.filter((t: any) => t.status === 'approved' || t.status === 'APPROVED')
        );
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      await tenantWebApi.patch('/ai-agent/config', config);
      setSuccessMsg('AI Agent configuration updated successfully!');
    } catch (e: any) {
      setErrorMsg(e.response?.data?.message || 'Failed to save AI configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddKeyword = () => {
    const trimmed = keywordInput.trim();
    if (!trimmed) return;
    const current = Array.isArray(config.auto_handoff_keywords)
      ? config.auto_handoff_keywords
      : (typeof config.auto_handoff_keywords === 'string'
          ? (config.auto_handoff_keywords as string).split(',').map((s) => s.trim())
          : []);

    if (!current.includes(trimmed)) {
      setConfig({
        ...config,
        auto_handoff_keywords: [...current, trimmed],
      });
    }
    setKeywordInput('');
  };

  const handleRemoveKeyword = (kw: string) => {
    const current = Array.isArray(config.auto_handoff_keywords)
      ? config.auto_handoff_keywords
      : (typeof config.auto_handoff_keywords === 'string'
          ? (config.auto_handoff_keywords as string).split(',').map((s) => s.trim())
          : []);

    setConfig({
      ...config,
      auto_handoff_keywords: current.filter((k) => k !== kw),
    });
  };

  const handleRunTest = async () => {
    if (!testPrompt.trim()) return;
    setTestingAI(true);
    setTestReply('');
    setTestError('');
    setIsTestHandoff(false);

    try {
      const res = await tenantWebApi.post<any>('/ai/test', {
        prompt: testPrompt,
        system_prompt: config.system_prompt,
        business_context: config.business_context,
        model: config.model,
        temperature: config.temperature,
        max_tokens: config.max_tokens,
      });

      if (res.data?.reply) {
        setTestReply(res.data.reply);
        setIsTestHandoff(Boolean(res.data.is_handoff));
      } else if (res.data?.error) {
        setTestError(res.data.error);
      }
    } catch (e: any) {
      setTestError(e.response?.data?.error || 'AI generation failed. Check API key configuration.');
    } finally {
      setTestingAI(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const keywordsList = Array.isArray(config.auto_handoff_keywords)
    ? config.auto_handoff_keywords
    : (typeof config.auto_handoff_keywords === 'string'
        ? (config.auto_handoff_keywords as string).split(',').map((s) => s.trim())
        : []);

  return (
    <FeaturePaywall
      featureName="Smart AI Agent Auto-Responder"
      featureIcon="🤖"
      featureDescription="Configure intelligent AI auto-replies to handle customer inquiries 24/7."
      minPlan="professional"
    >
      <div className="w-full space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">AI Customer Support Agent</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Configure automated LLM customer service, FAQ ingestion, smart handoffs, and 24h window compliance
            </p>
          </div>
          <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setConfig({ ...config, is_enabled: !config.is_enabled })}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm ${
              config.is_enabled
                ? 'bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/30'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            {config.is_enabled ? '● AI Agent Enabled' : '○ AI Agent Disabled'}
          </button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : '💾 Save Settings'}
          </Button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs font-semibold rounded-xl">
          ✓ {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs font-semibold rounded-xl">
          ⚠️ {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Configuration Settings (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Provider & Model */}
          <Card className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              1. LLM Provider & Model Selection
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="AI Provider"
                value={config.ai_provider || 'groq'}
                onChange={(e) => setConfig({ ...config, ai_provider: e.target.value })}
                options={PROVIDER_OPTIONS}
              />
              <Select
                label="Model"
                value={config.model}
                onChange={(e) => setConfig({ ...config, model: e.target.value })}
                options={MODEL_OPTIONS}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Context History Messages
                </label>
                <input
                  type="number"
                  min="2"
                  max="30"
                  value={config.max_context_messages || 8}
                  onChange={(e) => setConfig({ ...config, max_context_messages: parseInt(e.target.value) || 8 })}
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                />
                <span className="text-[10px] text-slate-500">Number of recent messages sent for context</span>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Creativity / Temperature
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="1.5"
                  value={config.temperature || 0.7}
                  onChange={(e) => setConfig({ ...config, temperature: parseFloat(e.target.value) || 0.7 })}
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                />
                <span className="text-[10px] text-slate-500">Lower is more factual (0.2 - 0.7)</span>
              </div>
            </div>
          </Card>

          {/* System Prompt & Persona */}
          <Card className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              2. System Persona & Core Instructions
            </h2>
            <p className="text-xs text-slate-400">
              Defines the tone, business rules, and behavior guidelines for the AI assistant.
            </p>
            <textarea
              value={config.system_prompt}
              onChange={(e) => setConfig({ ...config, system_prompt: e.target.value })}
              rows={4}
              className="w-full text-xs rounded-xl border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-3 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-sans"
              placeholder="You are a helpful, professional WhatsApp customer service assistant..."
            />
          </Card>

          {/* Business Context & FAQs */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                3. Business Context & Knowledge Base (FAQs)
              </h2>
              <Badge color="red">Tenant-Scoped</Badge>
            </div>
            <p className="text-xs text-slate-400">
              Paste your product details, operating hours, return policies, pricing tiers, and common questions.
            </p>
            <textarea
              value={config.business_context || ''}
              onChange={(e) => setConfig({ ...config, business_context: e.target.value })}
              rows={6}
              className="w-full text-xs rounded-xl border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-3 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono"
              placeholder="Operating Hours: Mon-Sat 9 AM to 7 PM&#10;Refunds: 7-day hassle free refunds&#10;Shipping: 2-3 business days nationwide"
            />
          </Card>

          {/* Auto Handoff Keywords */}
          <Card className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              4. Human Team Handoff Triggers
            </h2>
            <p className="text-xs text-slate-400">
              When a customer types any of these keywords, the conversation is automatically flagged as{' '}
              <span className="font-semibold text-red-400">needs_human</span> and the AI will cease auto-replies.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddKeyword())}
                placeholder="Type keyword (e.g. human, manager, call me) and press Enter"
                className="flex-1 text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
              <Button size="sm" variant="outline" onClick={handleAddKeyword}>
                + Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {keywordsList.map((kw) => (
                <span
                  key={kw}
                  className="bg-slate-950 text-slate-300 text-xs px-2.5 py-1 rounded-full border border-slate-800 flex items-center gap-1.5 font-medium"
                >
                  <span>{kw}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveKeyword(kw)}
                    className="text-slate-400 hover:text-red-400 font-bold text-xs"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>

            <div className="pt-2">
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Handoff Notice Message to Customer
              </label>
              <Input
                value={config.handoff_message || ''}
                onChange={(e) => setConfig({ ...config, handoff_message: e.target.value })}
                placeholder="Let me connect you with one of our human team members."
              />
            </div>
          </Card>

          {/* Greeting Image, Auto-Reply Image & Template Fallback */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                5. Auto-Reply Image & Template Intelligence
              </h2>
              <Badge color="green">Active</Badge>
            </div>
            <p className="text-xs text-slate-400">
              Configure images to send with AI auto-replies, and set a fallback template for when the 24h customer service window has expired.
            </p>

            {/* Welcome Image (greeting only) */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Welcome Image URL (Sent on "hi" / greeting)
              </label>
              <input
                type="text"
                value={config.welcome_image_url || ''}
                onChange={(e) => setConfig({ ...config, welcome_image_url: e.target.value })}
                placeholder="https://vonecrm.vonedigitals.com/storage/media/welcome_banner.jpg"
                className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2.5 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Sent specifically when a customer says "hi", "hello", or similar greetings.
              </span>
            </div>

            {config.welcome_image_url && (
              <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-slate-950 max-w-sm">
                <img
                  src={config.welcome_image_url}
                  alt="Greeting Preview"
                  className="w-full h-32 object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="p-1.5 text-[10px] text-slate-400 truncate bg-slate-900/90">
                  Preview: {config.welcome_image_url}
                </div>
              </div>
            )}

            {/* Auto-Reply Image for AI responses */}
            <div className="border-t border-slate-800 pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm">📷</span>
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Auto-Reply Image with AI Responses</h3>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Image Send Mode
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800">
                  {[
                    { value: 'greeting_only' as const, label: '👋 Greeting Only', desc: 'Only on hi/hello' },
                    { value: 'always' as const, label: '📷 Always', desc: 'Every AI reply' },
                    { value: 'never' as const, label: '🚫 Never', desc: 'Text only' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setConfig({ ...config, auto_reply_image_mode: opt.value })}
                      className={`text-xs py-2 px-2 rounded font-medium transition-all text-center ${
                        config.auto_reply_image_mode === opt.value
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      <div>{opt.label}</div>
                      <div className="text-[10px] mt-0.5 opacity-80">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Auto-Reply Image URL
                </label>
                <input
                  type="text"
                  value={config.auto_reply_image_url || ''}
                  onChange={(e) => setConfig({ ...config, auto_reply_image_url: e.target.value })}
                  placeholder="https://vonecrm.vonedigitals.com/storage/media/ai_reply_banner.jpg"
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2.5 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono"
                />
                <span className="text-[10px] text-slate-500 block mt-1">
                  {config.auto_reply_image_mode === 'always'
                    ? 'This image will be sent with EVERY AI auto-reply message.'
                    : config.auto_reply_image_mode === 'greeting_only'
                    ? 'Used as fallback greeting image if welcome image URL is not set.'
                    : 'Image sending is disabled. Switch mode to enable.'}
                </span>
              </div>

              {config.auto_reply_image_url && config.auto_reply_image_mode !== 'never' && (
                <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-slate-950 max-w-sm">
                  <img
                    src={config.auto_reply_image_url}
                    alt="Auto-Reply Image Preview"
                    className="w-full h-28 object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="p-1.5 text-[10px] text-slate-400 truncate bg-slate-900/90">
                    Auto-Reply Image: {config.auto_reply_image_url}
                  </div>
                </div>
              )}
            </div>

            {/* Fallback Template when 24h window expired */}
            <div className="border-t border-slate-800 pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm">📋</span>
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">24h Window Expired — Template Fallback</h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                When a customer replies after the <span className="font-semibold text-red-400">24-hour service window</span> has expired,
                the AI cannot send free-form text (Meta restriction). Configure an approved template below to automatically send as a reply
                to re-engage the customer.
              </p>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Fallback Template
                </label>
                <select
                  value={config.auto_reply_template_id ?? ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      auto_reply_template_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 p-2.5 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                >
                  <option value="">— No fallback template (skip auto-reply outside window) —</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category}) — {t.body_text ? t.body_text.substring(0, 60) + '...' : 'No body'}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-500 block mt-1">
                  Only approved Meta templates are shown. The template will be sent with the customer's name as {'{{1}}'}.
                </span>
              </div>

              {config.auto_reply_template_id && (
                <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-1">
                    <span>✅</span>
                    <span>Fallback Template Configured</span>
                  </div>
                  <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                    When a customer messages outside the 24h window, the selected template will be sent automatically.
                    This re-opens the conversation window so subsequent replies can use AI text responses.
                  </p>
                </div>
              )}
            </div>

            {/* Template Sync Info */}
            <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <span>⚡</span>
                <span>Real-Time WhatsApp Template Synchronization Active</span>
              </div>
              <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                Your AI agent automatically loads all approved templates. If a customer asks questions like <em>"tell me more"</em>, <em>"what is the offer?"</em>, or clicks quick reply buttons, the AI provides instant, accurate assistance!
              </p>
            </div>
          </Card>
        </div>

        {/* Right Column: Live Interactive AI Sandbox (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-4 bg-slate-900 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-lg">🧪</span>
                <h2 className="font-bold text-slate-100 text-sm">Interactive AI Sandbox</h2>
              </div>
              <Badge color="green">Live Simulation</Badge>
            </div>
            <p className="text-xs text-slate-400">
              Test how your AI agent will respond to real customer WhatsApp inquiries using your current persona & FAQs.
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Simulated Customer Message
              </label>
              <textarea
                value={testPrompt}
                onChange={(e) => setTestPrompt(e.target.value)}
                rows={3}
                className="w-full text-xs rounded-xl border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2.5 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                placeholder="Type question..."
              />
            </div>

            <Button size="sm" onClick={handleRunTest} disabled={testingAI} className="w-full">
              {testingAI ? '🤖 Generating AI Reply...' : '▶ Run Test Prompt'}
            </Button>

            {testError && (
              <div className="p-3 bg-rose-950/60 text-rose-300 text-xs rounded-xl border border-rose-800/80">
                {testError}
              </div>
            )}

            {testReply && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center justify-between">
                  <span>Simulated WhatsApp Bubble</span>
                  {isTestHandoff && <Badge color="red">Handed off to Human</Badge>}
                </div>
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl text-xs text-slate-100 leading-relaxed relative">
                  <div className="flex items-center gap-1.5 mb-1 text-[10px] text-red-400 font-bold">
                    <span>🤖 AI Assistant</span>
                    <span className="font-normal text-slate-500">· WhatsApp Outbound</span>
                  </div>
                  <p className="whitespace-pre-wrap">{testReply}</p>
                </div>
              </div>
            )}
          </Card>

          {/* Compliance & Rules Card */}
          <Card className="space-y-2.5 bg-slate-950 border border-slate-800">
            <h3 className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
              <span>🛡️</span> Meta & WhatsApp Compliance Rules
            </h3>
            <ul className="text-xs text-slate-400 space-y-1.5 list-disc pl-4">
              <li>AI only replies within the active <strong>24-hour service window</strong>.</li>
              <li>Auto-handoff triggers immediately set conversation status to <strong>needs_human</strong>.</li>
              <li>Low-confidence queries automatically redirect to human agents without hallucinating.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  </FeaturePaywall>
  );
}
