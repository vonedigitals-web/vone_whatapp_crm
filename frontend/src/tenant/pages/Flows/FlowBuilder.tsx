import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Badge } from '@/shared/components/ui/Badge';
import type { Flow } from '@/shared/types';

interface FlowNode {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  config: Record<string, any>;
}

interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  handle?: string;
}

interface FlowData {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

const NODE_TYPES = [
  { type: 'send_message', label: 'Send Message', color: 'bg-blue-500', icon: '💬', desc: 'Send text or template' },
  { type: 'ask_question', label: 'Ask Question', color: 'bg-amber-500', icon: '❓', desc: 'Ask & save to custom field' },
  { type: 'condition', label: 'Condition Branch', color: 'bg-purple-500', icon: '🔀', desc: 'Branch on customer reply' },
  { type: 'wait', label: 'Wait Delay', color: 'bg-orange-500', icon: '⏳', desc: 'Pause execution' },
  { type: 'ai_reply', label: 'AI Reply', color: 'bg-emerald-500', icon: '🤖', desc: 'Smart AI Assistant' },
  { type: 'human_handoff', label: 'Human Handoff', color: 'bg-rose-500', icon: '👤', desc: 'Transfer to live agent' },
];

const TRIGGER_TYPES = [
  { value: 'keyword', label: 'Keyword Match' },
  { value: 'button_click', label: 'Button Click' },
  { value: 'new_contact', label: 'New Contact' },
  { value: 'no_reply_timeout', label: 'No Reply Timeout' },
];

let nodeCounter = 0;

function generateNodeId() {
  return `node_${Date.now()}_${++nodeCounter}`;
}

export default function FlowBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Flow meta
  const [flowName, setFlowName] = useState('New WhatsApp Automation Flow');
  const [triggerType, setTriggerType] = useState('keyword');
  const [triggerValue, setTriggerValue] = useState('price');
  const [isActive, setIsActive] = useState(true);

  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<FlowEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const [draggingType, setDraggingType] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [connecting, setConnecting] = useState<string | null>(null);

  // Image Upload state for flow nodes
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedNodeId) return;

    setUploadingImage(true);
    setUploadError('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await tenantWebApi.post<any>('/flows/upload-media', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.url;
      if (url) {
        updateNodeConfig('image_url', url);
        updateNodeConfig('media_type', 'image');
      }
    } catch (err: any) {
      setUploadError(err.response?.data?.message || 'Failed to upload image. Please try again.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!id || id === 'new') {
      const defaultFlow: any = {
        id: 0,
        name: 'Price & Lead Qualification Flow',
        trigger_type: 'keyword',
        trigger_value: 'price',
        is_active: true,
        node_count: 3,
        flow_json: {
          nodes: [
            { id: 'node_1', type: 'send_message', label: '💬 Send Price List', x: 80, y: 120, config: { message: 'Hi {{name}}! Here is our standard pricing catalog for 2026.' } },
            { id: 'node_2', type: 'ask_question', label: '❓ Ask for City', x: 380, y: 120, config: { question: 'Which city are you located in so we can send local branch pricing?', field_key: 'city' } },
            { id: 'node_3', type: 'send_message', label: '✅ Thanks & Follow-up', x: 680, y: 120, config: { message: 'Thank you! We have recorded your city as {{city}}. An executive will contact you shortly!' } },
          ],
          edges: [
            { id: 'edge_1', from: 'node_1', to: 'node_2' },
            { id: 'edge_2', from: 'node_2', to: 'node_3' },
          ],
        },
      };
      setFlow(defaultFlow);
      setFlowName(defaultFlow.name);
      setTriggerType(defaultFlow.trigger_type);
      setTriggerValue(defaultFlow.trigger_value);
      setIsActive(defaultFlow.is_active);
      setNodes(defaultFlow.flow_json.nodes);
      setEdges(defaultFlow.flow_json.edges);
      setLoading(false);
      return;
    }

    tenantWebApi
      .get<Flow>(`/flows/${id}`)
      .then((res) => {
        const raw = res.data as any;
        const f = raw?.data || raw;
        setFlow(f);
        setFlowName(f.name || 'Untitled Flow');
        setTriggerType(f.trigger_type || 'keyword');
        setTriggerValue(f.trigger_value || '');
        setIsActive(f.is_active !== undefined ? Boolean(f.is_active) : true);
        const fd: FlowData = f.flow_json || f.flow_data || { nodes: [], edges: [] };
        setNodes(fd.nodes || []);
        setEdges(fd.edges || []);
      })
      .catch(() => {
        setError('Failed to load flow');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  const handlePaletteDragStart = (e: React.DragEvent, type: string) => {
    e.dataTransfer.setData('node-type', type);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingType(type);
  };

  const handleCanvasDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('node-type');
      if (!type) return;

      const canvasRect = canvasRef.current?.getBoundingClientRect();
      const x = canvasRect ? e.clientX - canvasRect.left : 100;
      const y = canvasRect ? e.clientY - canvasRect.top : 100;

      const nodeType = NODE_TYPES.find((n) => n.type === type);
      const newNode: FlowNode = {
        id: generateNodeId(),
        type,
        label: nodeType?.label || type,
        x: Math.max(0, x),
        y: Math.max(0, y),
        config: type === 'ask_question' ? { field_key: 'city', question: 'Please provide your details:' } : {},
      };
      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(newNode.id);
    },
    []
  );

  const handleCanvasDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (connecting) {
      if (connecting !== nodeId) {
        const edgeId = `${connecting}->${nodeId}`;
        const exists = edges.some((ed) => ed.id === edgeId);
        if (!exists) {
          setEdges((prev) => [...prev, { id: edgeId, from: connecting, to: nodeId }]);
        }
      }
      setConnecting(null);
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const handleNodeDrag = (nodeId: string, dx: number, dy: number) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, x: n.x + dx, y: n.y + dy } : n
      )
    );
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  const updateNodeConfig = (key: string, value: any) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? { ...n, config: { ...n.config, [key]: value } }
          : n
      )
    );
  };

  const updateNodeLabel = (label: string) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNodeId ? { ...n, label } : n))
    );
  };

  const deleteNode = (nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.from !== nodeId && e.to !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const deleteEdge = (edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSaveSuccess(false);
    try {
      const payload = {
        name: flowName.trim() || 'WhatsApp Automation Flow',
        trigger_type: triggerType,
        trigger_value: triggerValue.trim(),
        flow_json: { nodes, edges },
        flow_data: { nodes, edges },
        is_active: isActive,
      };

      if (!flow?.id || flow.id === 0) {
        const res = await tenantWebApi.post<any>('/flows', payload);
        const createdId = res.data?.data?.id ?? res.data?.flow?.id ?? res.data?.id;
        setSaveSuccess(true);
        if (createdId) {
          navigate(`/flows/${createdId}/builder`, { replace: true });
        }
      } else {
        await tenantWebApi.patch(`/flows/${flow.id}`, payload);
        setSaveSuccess(true);
      }
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setError('Failed to save flow.');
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
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-slate-950 text-slate-100">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-3">
          <Link to="/flows" className="text-slate-400 hover:text-white text-sm font-medium">
            ← Back
          </Link>
          <div className="h-5 w-px bg-slate-700" />
          <input
            type="text"
            value={flowName}
            onChange={(e) => setFlowName(e.target.value)}
            className="font-bold text-white border-b border-dashed border-slate-700 focus:border-red-500 focus:outline-none px-1 text-base bg-transparent"
            placeholder="Flow Name..."
          />
        </div>

        {/* Trigger settings */}
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-400">Trigger:</span>
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 text-slate-200 px-2 py-1 text-xs focus:ring-1 focus:ring-red-500"
          >
            {TRIGGER_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          {(triggerType === 'keyword' || triggerType === 'button_click') && (
            <input
              type="text"
              value={triggerValue}
              onChange={(e) => setTriggerValue(e.target.value)}
              placeholder={triggerType === 'keyword' ? 'e.g. price, menu' : 'e.g. BTN_YES'}
              className="rounded border border-slate-700 bg-slate-950 text-slate-100 px-2 py-1 text-xs w-32 focus:ring-1 focus:ring-red-500"
            />
          )}
          <button
            type="button"
            onClick={() => setIsActive(!isActive)}
            className={`px-2.5 py-1 rounded text-xs font-semibold ${
              isActive ? 'bg-red-950/60 text-red-400 border border-red-800/80' : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            {isActive ? '● Active' : '○ Inactive'}
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {saveSuccess && <span className="text-xs text-emerald-400 font-medium">✓ Saved successfully!</span>}
          {error && <span className="text-xs text-rose-400 font-medium">{error}</span>}
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : '💾 Save Flow'}
          </Button>
        </div>
      </div>

      {/* Main Canvas + Sidebar Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Palette */}
        <div className="hidden md:flex w-56 flex-col border-r border-slate-800 bg-slate-900 p-3 shrink-0 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Add Flow Nodes
          </div>
          <p className="text-[11px] text-slate-400 mb-3">Drag nodes onto the canvas to construct your automation.</p>
          <div className="space-y-2">
            {NODE_TYPES.map((nt) => (
              <div
                key={nt.type}
                draggable
                onDragStart={(e) => handlePaletteDragStart(e, nt.type)}
                className="flex cursor-grab items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs font-medium text-slate-300 shadow-sm hover:border-red-500/60 hover:bg-red-950/20 transition-all active:cursor-grabbing"
              >
                <span className="text-base">{nt.icon}</span>
                <div>
                  <div className="font-semibold text-white">{nt.label}</div>
                  <div className="text-[10px] text-slate-400">{nt.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto border-t border-slate-800 pt-3 text-[11px] text-slate-400">
            💡 <strong>Pro-Tip:</strong> Click <span className="text-red-400 font-semibold">"Connect Next"</span> on any node, then click another node to draw an edge.
          </div>
        </div>

        {/* Canvas */}
        <div
          ref={canvasRef}
          className="relative flex-1 overflow-auto bg-slate-950"
          onDrop={handleCanvasDrop}
          onDragOver={handleCanvasDragOver}
          onClick={(e) => {
            if (e.target === canvasRef.current) {
              if (!connecting) setSelectedNodeId(null);
              if (connecting) setConnecting(null);
            }
          }}
          style={{
            backgroundImage: 'radial-gradient(circle, #334155 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* SVG Edges */}
          <svg className="absolute inset-0 h-full w-full pointer-events-none" style={{ zIndex: 1 }}>
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
              </marker>
            </defs>
            {edges.map((edge) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;
              const x1 = fromNode.x + 90;
              const y1 = fromNode.y + 35;
              const x2 = toNode.x + 90;
              const y2 = toNode.y + 35;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <g key={edge.id}>
                  <path
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    stroke="#64748b"
                    strokeWidth={2.5}
                    fill="none"
                    markerEnd="url(#arrow)"
                  />
                  <circle
                    cx={mx}
                    cy={my}
                    r={7}
                    fill="#ef4444"
                    className="cursor-pointer pointer-events-auto hover:scale-125 transition-transform"
                    onClick={() => deleteEdge(edge.id)}
                  >
                    <title>Click to delete connection</title>
                  </circle>
                  <text x={mx} y={my + 3} textAnchor="middle" fill="white" fontSize="9" fontWeight="bold" className="pointer-events-none">
                    ✕
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Render Nodes */}
          {nodes.map((node) => {
            const nt = NODE_TYPES.find((n) => n.type === node.type);
            return (
              <DraggableNode
                key={node.id}
                node={node}
                nt={nt}
                isSelected={selectedNodeId === node.id}
                isConnectingSource={connecting === node.id}
                onMouseDown={handleNodeMouseDown}
                onSelect={() => setSelectedNodeId(node.id)}
                onDrag={handleNodeDrag}
                onDelete={() => deleteNode(node.id)}
                onConnect={() => setConnecting(node.id)}
              />
            );
          })}
        </div>

        {/* Right Node Inspector */}
        {selectedNode ? (
          <div className="w-80 border-l border-slate-800 bg-slate-900 p-4 shrink-0 overflow-y-auto shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-white text-sm">Node Configuration</h3>
              <Badge color="red">{selectedNode.type.toUpperCase()}</Badge>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Node Title</label>
              <Input
                value={selectedNode.label}
                onChange={(e) => updateNodeLabel(e.target.value)}
                placeholder="Label..."
              />
            </div>

            {/* Config per node type */}
            {selectedNode.type === 'send_message' && (
              <div className="space-y-3">
                {/* Message format selector */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Message Format</label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        updateNodeConfig('image_url', '');
                        updateNodeConfig('media_type', 'none');
                      }}
                      className={`text-xs py-1.5 px-2 rounded font-medium transition-all ${
                        !selectedNode.config.image_url
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      💬 Text Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateNodeConfig('media_type', 'image');
                      }}
                      className={`text-xs py-1.5 px-2 rounded font-medium transition-all ${
                        selectedNode.config.image_url || selectedNode.config.media_type === 'image'
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      📷 Image + Text
                    </button>
                  </div>
                </div>

                {/* Image Upload & URL Section */}
                {(selectedNode.config.media_type === 'image' || selectedNode.config.image_url) && (
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <span>📷</span> WhatsApp Image
                      </label>
                      {selectedNode.config.image_url && (
                        <button
                          type="button"
                          onClick={() => {
                            updateNodeConfig('image_url', '');
                            updateNodeConfig('media_type', 'none');
                          }}
                          className="text-[11px] text-rose-400 hover:text-rose-300 font-medium"
                        >
                          ✕ Remove Image
                        </button>
                      )}
                    </div>

                    {/* Image Preview if exists */}
                    {selectedNode.config.image_url && (
                      <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-slate-900 group">
                        <img
                          src={selectedNode.config.image_url}
                          alt="Flow Node Preview"
                          className="w-full h-32 object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                        <div className="p-1.5 text-[10px] text-slate-400 truncate bg-slate-950/80">
                          {selectedNode.config.image_url}
                        </div>
                      </div>
                    )}

                    {/* Upload button & hidden file input */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageUpload}
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                    />

                    <div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="w-full text-xs flex items-center justify-center gap-1.5 border-dashed border-slate-700 hover:border-red-500 hover:bg-red-950/20"
                      >
                        {uploadingImage ? (
                          <>
                            <Spinner size="sm" />
                            <span>Uploading Image...</span>
                          </>
                        ) : (
                          <>
                            <span>📁</span>
                            <span>{selectedNode.config.image_url ? 'Change Image File' : 'Upload Image (PNG/JPG/WEBP)'}</span>
                          </>
                        )}
                      </Button>
                    </div>

                    {uploadError && <p className="text-[11px] text-rose-400 font-medium">{uploadError}</p>}

                    {/* Direct Image URL input */}
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">Or paste Image URL:</label>
                      <input
                        type="text"
                        value={selectedNode.config.image_url || ''}
                        onChange={(e) => {
                          updateNodeConfig('image_url', e.target.value);
                          updateNodeConfig('media_type', 'image');
                        }}
                        placeholder="https://example.com/banner.jpg"
                        className="w-full text-xs rounded-lg border border-slate-700 bg-slate-900 text-slate-100 placeholder-slate-500 p-2 focus:ring-1 focus:ring-red-500"
                      />
                    </div>
                  </div>
                )}

                {/* Message / Caption Textarea */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">
                    {selectedNode.config.image_url ? 'Image Caption / Message' : 'WhatsApp Message Text'}
                  </label>
                  <textarea
                    value={selectedNode.config.message || ''}
                    onChange={(e) => updateNodeConfig('message', e.target.value)}
                    rows={4}
                    className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2.5 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                    placeholder="Type message text... (Supports {{name}}, {{phone}}, {{city}})"
                  />
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                    <span>Tags:</span>
                    <button type="button" onClick={() => updateNodeConfig('message', (selectedNode.config.message || '') + ' {{name}}')} className="text-red-400 underline hover:text-red-300">{'{{name}}'}</button>,
                    <button type="button" onClick={() => updateNodeConfig('message', (selectedNode.config.message || '') + ' {{city}}')} className="text-red-400 underline hover:text-red-300">{'{{city}}'}</button>,
                    <button type="button" onClick={() => updateNodeConfig('message', (selectedNode.config.message || '') + ' {{phone}}')} className="text-red-400 underline hover:text-red-300">{'{{phone}}'}</button>
                  </div>
                </div>
              </div>
            )}

            {selectedNode.type === 'ask_question' && (
              <div className="space-y-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="text-xs font-semibold text-slate-200 block mb-1">Question Prompt</label>
                  <textarea
                    value={selectedNode.config.question || ''}
                    onChange={(e) => updateNodeConfig('question', e.target.value)}
                    rows={3}
                    className="w-full text-xs rounded-lg border border-slate-700 p-2 focus:ring-2 focus:ring-red-500 bg-slate-900 text-slate-100 placeholder-slate-500"
                    placeholder="e.g. Which city are you located in?"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-200 block mb-1">Save Answer to Custom Field</label>
                  <input
                    type="text"
                    value={selectedNode.config.field_key || ''}
                    onChange={(e) => updateNodeConfig('field_key', e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                    placeholder="e.g. city, budget, email, interest"
                    className="w-full text-xs rounded-lg border border-slate-700 p-2 focus:ring-2 focus:ring-red-500 bg-slate-900 text-slate-100 font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Answer will automatically sync to contact's custom fields!</p>
                </div>
              </div>
            )}

            {selectedNode.type === 'condition' && (
              <div className="space-y-2 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <label className="text-xs font-semibold text-slate-200 block">Condition Field</label>
                <input
                  type="text"
                  value={selectedNode.config.field_key || ''}
                  onChange={(e) => updateNodeConfig('field_key', e.target.value)}
                  placeholder="e.g. city"
                  className="w-full text-xs rounded-lg border border-slate-700 p-2 bg-slate-900 text-slate-100"
                />
                <label className="text-xs font-semibold text-slate-200 block mt-2">Operator & Value</label>
                <select
                  value={selectedNode.config.operator || 'equals'}
                  onChange={(e) => updateNodeConfig('operator', e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-700 p-2 bg-slate-900 text-slate-100"
                >
                  <option value="equals">Equals</option>
                  <option value="contains">Contains</option>
                  <option value="not_equals">Does not equal</option>
                </select>
                <input
                  type="text"
                  value={selectedNode.config.value || ''}
                  onChange={(e) => updateNodeConfig('value', e.target.value)}
                  placeholder="Expected value (e.g. Mumbai)"
                  className="w-full text-xs rounded-lg border border-slate-700 p-2 bg-slate-900 text-slate-100 mt-1"
                />
              </div>
            )}

            {selectedNode.type === 'wait' && (
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Delay (seconds)</label>
                <input
                  type="number"
                  value={selectedNode.config.delay_seconds || 5}
                  onChange={(e) => updateNodeConfig('delay_seconds', parseInt(e.target.value) || 0)}
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 p-2 focus:border-red-500"
                />
              </div>
            )}

            {selectedNode.type === 'human_handoff' && (
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Handoff Message</label>
                <textarea
                  value={selectedNode.config.message || ''}
                  onChange={(e) => updateNodeConfig('message', e.target.value)}
                  rows={3}
                  className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 p-2 focus:border-red-500"
                  placeholder="Connecting you to our support team..."
                />
              </div>
            )}

            {selectedNode.type === 'ai_reply' && (
              <div className="space-y-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <span>🤖</span>
                  <span>Smart AI Assistant Auto-Reply</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  When execution reaches this node, the AI agent dynamically crafts an intelligent response using your tenant's knowledge base, active approved templates, and the conversation history.
                </p>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Custom Node Prompt / Instructions (Optional)</label>
                  <textarea
                    value={selectedNode.config.prompt_instructions || ''}
                    onChange={(e) => updateNodeConfig('prompt_instructions', e.target.value)}
                    rows={3}
                    className="w-full text-xs rounded-lg border border-slate-700 bg-slate-900 text-slate-100 p-2 placeholder-slate-500 focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. Focus on answering pricing questions or explaining our consultation offer."
                  />
                </div>
                <div className="p-2.5 bg-emerald-950/30 border border-emerald-800/40 rounded-lg text-[11px] text-emerald-300">
                  ✨ <strong>Template-Aware:</strong> AI automatically reads all active WhatsApp templates so customers get instant, accurate answers about promotions and discounts!
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConnecting(selectedNode.id)}
                className="w-full"
              >
                🔗 Connect Next Node
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => deleteNode(selectedNode.id)}
                className="w-full"
              >
                🗑️ Delete Node
              </Button>
            </div>
          </div>
        ) : (
          <div className="hidden md:flex w-80 shrink-0 border-l border-slate-800 bg-slate-900 p-6 flex-col items-center justify-center text-center text-slate-500">
            <span className="text-3xl mb-2">🖱️</span>
            <p className="text-xs font-medium">Select any node on canvas to configure its settings</p>
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableNode({
  node,
  nt,
  isSelected,
  isConnectingSource,
  onMouseDown,
  onSelect,
  onDrag,
  onDelete,
  onConnect,
}: {
  node: FlowNode;
  nt: typeof NODE_TYPES[number] | undefined;
  isSelected: boolean;
  isConnectingSource: boolean;
  onMouseDown: (e: React.MouseEvent, id: string) => void;
  onSelect: () => void;
  onDrag: (id: string, dx: number, dy: number) => void;
  onDelete: () => void;
  onConnect: () => void;
}) {
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
    onMouseDown(e, node.id);

    const handleMouseMove = (ev: MouseEvent) => {
      if (!dragging.current) return;
      const dx = ev.clientX - lastPos.current.x;
      const dy = ev.clientY - lastPos.current.y;
      lastPos.current = { x: ev.clientX, y: ev.clientY };
      onDrag(node.id, dx, dy);
    };

    const handleMouseUp = () => {
      dragging.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div
      onMouseDown={handleMouseDown}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`absolute cursor-pointer select-none rounded-xl border-2 p-3 shadow-md transition-all ${
        isSelected
          ? 'border-red-600 ring-4 ring-red-950/70 bg-slate-900 shadow-red-600/20'
          : isConnectingSource
          ? 'border-emerald-500 ring-4 ring-emerald-950/70 bg-slate-900 animate-pulse'
          : 'border-slate-800 bg-slate-900/95 hover:border-slate-700'
      }`}
      style={{ left: node.x, top: node.y, zIndex: isSelected ? 10 : 2, width: 220 }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base shrink-0">{nt?.icon || '📦'}</span>
          <span className="text-xs font-bold text-white truncate">{node.label}</span>
        </div>
      </div>

      <div className="text-[11px] text-slate-400">
        {node.type === 'send_message' && (
          <div className="space-y-1">
            {node.config.image_url && (
              <div className="relative rounded-md overflow-hidden mb-1.5 border border-slate-700/80 bg-slate-950">
                <img
                  src={node.config.image_url}
                  alt="flow preview"
                  className="w-full h-16 object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <span className="absolute bottom-1 right-1 bg-black/85 text-[9px] text-white px-1.5 py-0.5 rounded font-bold shadow-sm">
                  📷 Image + Text
                </span>
              </div>
            )}
            <div className="line-clamp-2">{node.config.message || (node.config.image_url ? 'Send Image with caption' : 'Send WhatsApp message')}</div>
          </div>
        )}
        {node.type === 'ask_question' && <div className="line-clamp-2">{`Ask: "${node.config.question || '...'}" → [${node.config.field_key || 'field'}]`}</div>}
        {node.type === 'condition' && <div className="line-clamp-2">{`Branch if [${node.config.field_key || 'field'}] ${node.config.operator || '=='} ${node.config.value || ''}`}</div>}
        {node.type === 'wait' && <div>{`Wait ${node.config.delay_seconds || 5}s`}</div>}
        {node.type === 'human_handoff' && <div>Transfer chat to live team</div>}
        {node.type === 'ai_reply' && (
          <div className="space-y-1">
            <span className="inline-block text-[10px] bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 px-1.5 py-0.5 rounded font-semibold">
              🤖 Template-Aware AI Reply
            </span>
            <div className="line-clamp-1 text-[10px] text-slate-400">
              {node.config.prompt_instructions || 'Groq AI auto-reply'}
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-1.5 text-[10px]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onConnect();
          }}
          className="font-semibold text-red-400 hover:text-red-300"
        >
          🔗 Connect
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="text-rose-400 hover:text-rose-300 font-semibold"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
