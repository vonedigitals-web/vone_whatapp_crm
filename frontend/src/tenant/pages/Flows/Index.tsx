import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { Modal } from '@/shared/components/ui/Modal';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { formatNumber, formatDateTime } from '@/shared/utils/formatters';
import type { Flow } from '@/shared/types';
import type { DataTableColumn } from '@/shared/components/ui/DataTable';

const TRIGGER_OPTIONS = [
  { value: 'keyword', label: 'Keyword Match' },
  { value: 'button_click', label: 'Button Click' },
  { value: 'new_contact', label: 'New Contact' },
  { value: 'no_reply_timeout', label: 'No Reply Timeout' },
];

const PREBUILT_TEMPLATES = [
  {
    id: 'price_lead_qualifier',
    title: '🏷️ Price List & City Lead Qualifier',
    description: 'Triggers when a customer sends "price", shares your pricing catalogue, captures their city into custom fields, and alerts sales.',
    trigger_type: 'keyword',
    trigger_value: 'price',
    flow_json: {
      nodes: [
        { id: 'n1', type: 'send_message', label: '💬 Send Price List', x: 80, y: 120, config: { message: 'Hi {{name}}! Here is our standard product price list for this season.' } },
        { id: 'n2', type: 'ask_question', label: '❓ Ask for City', x: 380, y: 120, config: { question: 'Which city are you located in so we can calculate shipping & local taxes?', field_key: 'city' } },
        { id: 'n3', type: 'send_message', label: '✅ Confirm & Route', x: 680, y: 120, config: { message: 'Got it! Your city ({{city}}) has been saved. An executive will reach out to you shortly.' } },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2' },
        { id: 'e2', from: 'n2', to: 'n3' },
      ],
    },
  },
  {
    id: 'ai_assistant_bot',
    title: '🤖 Smart AI Customer Assistant',
    description: 'Answers customer inquiries in real-time using advanced AI with automatic human team handoff when requested.',
    trigger_type: 'keyword',
    trigger_value: 'help',
    flow_json: {
      nodes: [
        { id: 'n1', type: 'send_message', label: '👋 Welcome Message', x: 80, y: 120, config: { message: 'Hello! Welcome to V ONE DIGITALS. How can we help you today?' } },
        { id: 'n2', type: 'ai_reply', label: '🤖 Smart AI Assistant', x: 380, y: 120, config: {} },
        { id: 'n3', type: 'human_handoff', label: '👤 Team Handoff', x: 680, y: 120, config: { message: 'Connecting you with an agent...' } },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2' },
        { id: 'e2', from: 'n2', to: 'n3' },
      ],
    },
  },
  {
    id: 'appointment_booking',
    title: '📅 Appointment Booking Flow',
    description: 'Captures preferred date & time, records answers into custom fields, and confirms booking.',
    trigger_type: 'keyword',
    trigger_value: 'book',
    flow_json: {
      nodes: [
        { id: 'n1', type: 'send_message', label: '📅 Booking Request', x: 80, y: 120, config: { message: 'Great! Let\'s schedule your service appointment.' } },
        { id: 'n2', type: 'ask_question', label: '❓ Preferred Date', x: 380, y: 120, config: { question: 'What is your preferred appointment date and time?', field_key: 'appointment_date' } },
        { id: 'n3', type: 'send_message', label: '✅ Booking Recorded', x: 680, y: 120, config: { message: 'Your appointment for {{appointment_date}} is noted! We will confirm shortly.' } },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2' },
        { id: 'e2', from: 'n2', to: 'n3' },
      ],
    },
  },
];

export default function Flows() {
  const navigate = useNavigate();
  const [flows, setFlows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [formName, setFormName] = useState('');
  const [formTrigger, setFormTrigger] = useState('keyword');
  const [formTriggerValue, setFormTriggerValue] = useState('price');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Runs analytics modal
  const [selectedFlowForRuns, setSelectedFlowForRuns] = useState<any | null>(null);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runsData, setRunsData] = useState<any | null>(null);

  const fetchFlows = () => {
    setLoading(true);
    tenantWebApi
      .get<any>('/flows')
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray(raw) ? raw : (raw?.data || raw?.flows || []);
        setFlows(Array.isArray(list) ? list : []);
      })
      .catch(() => setFlows([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchFlows();
  }, []);

  const handleCreate = async () => {
    if (!formName.trim()) {
      setFormError('Flow name is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const res = await tenantWebApi.post<any>('/flows', {
        name: formName.trim(),
        trigger_type: formTrigger,
        trigger_value: formTriggerValue.trim(),
        is_active: true,
        flow_json: {
          nodes: [
            { id: 'node_1', type: 'send_message', label: '💬 Send Message', x: 100, y: 120, config: { message: 'Hello! How can we help you today?' } },
            { id: 'node_2', type: 'ask_question', label: '❓ Ask Question', x: 400, y: 120, config: { question: 'Which city are you located in?', field_key: 'city' } },
          ],
          edges: [{ id: 'e1', from: 'node_1', to: 'node_2' }],
        },
      });
      setShowCreate(false);
      const newId = res.data?.data?.id || res.data?.id;
      if (newId) {
        navigate(`/flows/${newId}/builder`);
      } else {
        fetchFlows();
      }
    } catch {
      setFormError('Failed to create flow.');
    } finally {
      setSaving(false);
    }
  };

  const handleInstallTemplate = async (template: typeof PREBUILT_TEMPLATES[0]) => {
    setLoading(true);
    try {
      const res = await tenantWebApi.post<any>('/flows', {
        name: template.title,
        trigger_type: template.trigger_type,
        trigger_value: template.trigger_value,
        flow_json: template.flow_json,
        is_active: true,
      });
      const newId = res.data?.data?.id || res.data?.id;
      if (newId) {
        navigate(`/flows/${newId}/builder`);
      } else {
        fetchFlows();
      }
    } catch {
      setLoading(false);
    }
  };

  const handleToggleActive = async (flow: any) => {
    try {
      await tenantWebApi.post(`/flows/${flow.id}/toggle`);
      fetchFlows();
    } catch {
      // fallback
    }
  };

  const handleViewRuns = async (flow: any) => {
    setSelectedFlowForRuns(flow);
    setRunsLoading(true);
    try {
      const res = await tenantWebApi.get(`/flows/${flow.id}/runs`);
      setRunsData(res.data);
    } catch {
      setRunsData(null);
    } finally {
      setRunsLoading(false);
    }
  };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'name',
      label: 'Flow Name',
      render: (f) => (
        <div className="space-y-0.5">
          <Link to={`/flows/${f.id}/builder`} className="font-semibold text-blue-600 hover:underline">
            {f.name}
          </Link>
          <div className="text-[11px] text-gray-500">
            {f.node_count || 0} nodes configured · Updated {formatDateTime(f.updated_at)}
          </div>
        </div>
      ),
    },
    {
      key: 'trigger_type',
      label: 'Trigger & Value',
      render: (f) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge color="blue">
            {f.trigger_type ? f.trigger_type.replace('_', ' ').toUpperCase() : 'KEYWORD'}
          </Badge>
          {f.trigger_value && (
            <span className="font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200">
              "{f.trigger_value}"
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'execution_count',
      label: 'Total Runs',
      render: (f) => (
        <button
          onClick={() => handleViewRuns(f)}
          className="text-xs font-semibold text-gray-800 hover:text-blue-600 underline flex items-center gap-1"
        >
          <span>🚀 {formatNumber(f.execution_count || 0)} runs</span>
        </button>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (f) => (
        <button
          onClick={() => handleToggleActive(f)}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${f.is_active
            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
        >
          {f.is_active ? '● Active' : '○ Inactive'}
        </button>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (f) => (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => handleViewRuns(f)}
            className="text-xs text-gray-600 hover:text-blue-600 font-medium px-2 py-1 bg-gray-50 border rounded"
          >
            📊 Analytics
          </button>
          <Link to={`/flows/${f.id}/builder`}>
            <Button variant="outline" size="sm">
              ✏️ Edit Canvas
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <FeaturePaywall
      featureName="Visual Flow Builder"
      featureIcon="🔀"
      featureDescription="Build automated chatbot conversation flows with visual drag & drop nodes."
      minPlan="professional"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">WhatsApp Automation Flows</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Build interactive chatbot flows, collect answers into custom fields, and automate WhatsApp customer journeys
            </p>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            + Create New Flow
          </Button>
        </div>

        {/* Prebuilt Templates Carousel */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            🚀 Instant Automation Blueprints
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PREBUILT_TEMPLATES.map((tmpl) => (
              <Card key={tmpl.id} className="hover:border-red-500/50 transition-all flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="font-bold text-white text-sm">{tmpl.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{tmpl.description}</p>
                  <div className="flex items-center gap-1.5 pt-1">
                    <span className="text-[10px] uppercase font-semibold text-slate-500">Trigger:</span>
                    <span className="font-mono text-xs bg-red-950/60 text-red-400 border border-red-800/80 px-1.5 py-0.5 rounded">
                      "{tmpl.trigger_value}"
                    </span>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{tmpl.flow_json.nodes.length} nodes</span>
                  <Button variant="outline" size="sm" onClick={() => handleInstallTemplate(tmpl)}>
                    Use Template →
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Flow List Table */}
        <DataTable
          columns={columns}
          data={flows}
          rowKey={(f) => f.id}
          loading={loading}
          emptyTitle="No automation flows created"
          emptyDescription="Create your first WhatsApp chatbot flow or install one of the ready-to-use blueprints above."
        />

        {/* Create Flow Modal */}
        <Modal
          open={showCreate}
          onClose={() => setShowCreate(false)}
          title="Create New Automation Flow"
        >
          <div className="space-y-4">
            {formError && (
              <div className="p-3 bg-red-50 text-red-600 text-xs rounded-lg">{formError}</div>
            )}
            <Input
              label="Flow Name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Price & Lead Qualification Flow"
            />
            <Select
              label="Trigger Type"
              value={formTrigger}
              onChange={(e) => setFormTrigger(e.target.value)}
              options={TRIGGER_OPTIONS}
            />
            {(formTrigger === 'keyword' || formTrigger === 'button_click') && (
              <Input
                label={formTrigger === 'keyword' ? 'Trigger Keyword(s)' : 'Button Payload'}
                value={formTriggerValue}
                onChange={(e) => setFormTriggerValue(e.target.value)}
                placeholder="e.g. price, catalogue, quote"
              />
            )}

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={saving}>
                {saving ? 'Creating...' : 'Open Flow Builder →'}
              </Button>
            </div>
          </div>
        </Modal>

        {/* Runs History Modal */}
        <Modal
          open={Boolean(selectedFlowForRuns)}
          onClose={() => setSelectedFlowForRuns(null)}
          title={`Execution Analytics: ${selectedFlowForRuns?.name || 'Flow'}`}
        >
          <div className="space-y-4">
            {runsLoading ? (
              <div className="py-12 flex justify-center"><Spinner /></div>
            ) : (
              <>
                {/* Stats overview */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-center">
                    <div className="text-xs text-slate-400 font-semibold uppercase">Total Triggered</div>
                    <div className="text-xl font-bold text-white mt-1">
                      {runsData?.stats?.total_runs || 0}
                    </div>
                  </div>
                  <div className="bg-emerald-950/40 p-3 rounded-lg border border-emerald-800/80 text-center">
                    <div className="text-xs text-emerald-400 font-semibold uppercase">Completed</div>
                    <div className="text-xl font-bold text-emerald-400 mt-1">
                      {runsData?.stats?.completed_runs || 0}
                    </div>
                  </div>
                  <div className="bg-red-950/40 p-3 rounded-lg border border-red-800/80 text-center">
                    <div className="text-xs text-red-400 font-semibold uppercase">Completion Rate</div>
                    <div className="text-xl font-bold text-red-400 mt-1">
                      {runsData?.stats?.completion_pct || 0}%
                    </div>
                  </div>
                </div>

                {/* Recent executions table */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Recent Executions & Captured Data
                  </div>
                  {runsData?.runs?.data?.length ? (
                    <div className="max-h-60 overflow-y-auto space-y-2">
                      {runsData.runs.data.map((r: any) => (
                        <div key={r.id} className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs flex justify-between items-center">
                          <div>
                            <div className="font-semibold text-white">
                              {r.contact?.name || r.contact?.phone || 'Customer'} ({r.contact?.phone})
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Started {formatDateTime(r.started_at)} · Status: <span className="font-semibold capitalize text-slate-200">{r.status}</span>
                            </div>
                            {r.collected_data && Object.keys(r.collected_data).length > 0 && (
                              <div className="mt-1 text-[11px] text-emerald-400 font-mono bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/80">
                                Captured: {JSON.stringify(r.collected_data)}
                              </div>
                            )}
                          </div>
                          <Badge color={r.status === 'completed' ? 'green' : (r.status === 'running' ? 'blue' : 'gray')}>
                            {r.status.toUpperCase()}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-4 text-center">No contacts have executed this flow yet.</p>
                  )}
                </div>
              </>
            )}

            <div className="flex justify-end pt-2 border-t">
              <Button variant="secondary" onClick={() => setSelectedFlowForRuns(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </FeaturePaywall>
  );
}
