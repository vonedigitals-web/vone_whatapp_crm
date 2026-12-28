import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatNumber, formatDateTime, formatCurrency } from '@/shared/utils/formatters';
import type { Campaign, Template, Contact, PaginatedResponse } from '@/shared/types';

interface Segment {
  id: number;
  name: string;
  rules?: any;
}

interface CampaignDetailData extends Campaign {
  progress?: { sent: number; total: number };
  template?: { id: number; name: string; category?: string };
  started_at?: string | null;
}

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const preselectedTemplateId = searchParams.get('template_id') || '';
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [campaign, setCampaign] = useState<CampaignDetailData | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState('');

  const [formName, setFormName] = useState('');
  const [formTemplateId, setFormTemplateId] = useState(preselectedTemplateId);
  const [formScheduledAt, setFormScheduledAt] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  // Audience Targeting State
  const [audienceType, setAudienceType] = useState<'all' | 'tag' | 'specific'>('all');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [contactSearch, setContactSearch] = useState('');

  useEffect(() => {
    (async () => {
      let tmpls: Template[] = [];
      let segs: Segment[] = [];
      let cList: Contact[] = [];
      try {
        const t = await tenantWebApi.get<PaginatedResponse<Template>>('/templates', { params: { per_page: 100 } });
        const raw = t.data;
        tmpls = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
      } catch {}
      try {
        const s = await tenantWebApi.get<Segment[]>('/segments');
        segs = Array.isArray(s.data) ? s.data : [];
      } catch {}
      try {
        const cRes = await tenantWebApi.get<{ data: Contact[] }>('/contacts', { params: { per_page: 100 } });
        const raw = cRes.data;
        cList = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
      } catch {}

      setTemplates(tmpls ?? []);
      setSegments(segs ?? []);
      setContacts(cList ?? []);
      if (preselectedTemplateId) {
        setFormTemplateId(preselectedTemplateId);
      }
    })();
  }, [preselectedTemplateId]);

  const [recipients, setRecipients] = useState<any[]>([]);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }
    setLoading(true);
    tenantWebApi
      .get<any>(`/campaigns/${id}`, { params: { per_page: 200 } })
      .then((res) => {
        const raw = res.data;
        const c = raw?.data?.campaign || raw?.campaign || raw?.data || raw;
        setCampaign(c);
        const recList = raw?.recipients?.data || raw?.recipients || [];
        setRecipients(Array.isArray(recList) ? recList : []);
      })
      .catch(() => setError('Could not load campaign.'))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  // Helper to check if contact has a specific tag name
  const contactHasTag = (contact: Contact, tag: string) => {
    if (!Array.isArray(contact.tags)) return false;
    return contact.tags.some((t: any) => (typeof t === 'string' ? t : t?.name) === tag);
  };

  // Extract unique tags across all contacts
  const uniqueTags = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => {
      (Array.isArray(c.tags) ? c.tags : []).forEach((t: any) => {
        const tagName = typeof t === 'string' ? t : t?.name;
        if (tagName) set.add(tagName);
      });
    });
    return Array.from(set);
  }, [contacts]);

  // Compute targeted contacts based on audience mode
  const targetRecipients = useMemo(() => {
    if (audienceType === 'all') return contacts;
    if (audienceType === 'tag') {
      if (!selectedTag) return [];
      return contacts.filter((c) => contactHasTag(c, selectedTag));
    }
    if (audienceType === 'specific') {
      return contacts.filter((c) => selectedContactIds.includes(c.id));
    }
    return contacts;
  }, [audienceType, contacts, selectedTag, selectedContactIds]);

  const toggleContact = (cId: number) => {
    setSelectedContactIds((prev) =>
      prev.includes(cId) ? prev.filter((id) => id !== cId) : [...prev, cId]
    );
  };

  const selectAllContacts = () => {
    setSelectedContactIds(contacts.map((c) => c.id));
  };

  const deselectAllContacts = () => {
    setSelectedContactIds([]);
  };

  const handleCreate = async () => {
    if (!formName.trim() || !formTemplateId) {
      setFormError('Name and template are required.');
      return;
    }

    if (targetRecipients.length === 0) {
      setFormError('Please select at least 1 contact for this campaign.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload: Record<string, any> = {
        name: formName.trim(),
        template_id: Number(formTemplateId),
      };

      if (audienceType !== 'all') {
        payload.contact_ids = targetRecipients.map((c) => c.id);
      }
      if (formScheduledAt) payload.scheduled_at = formScheduledAt;

      const res = await tenantWebApi.post<any>('/campaigns', payload);
      const raw = res.data;
      const newId = raw?.data?.id ?? raw?.id ?? raw?.campaign?.id;
      if (newId) {
        navigate(`/broadcast/${newId}`);
      } else {
        navigate('/broadcast');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to create campaign.';
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleLaunch = async () => {
    if (!campaign) return;
    setLaunching(true);
    setError('');
    try {
      const res = await tenantWebApi.post<any>(`/campaigns/${campaign.id}/launch`);
      const updated = res.data?.data || res.data;
      if (updated && updated.status) {
        setCampaign((prev) => prev ? { ...prev, ...updated } : updated);
      } else {
        setCampaign((prev) => prev ? { ...prev, status: 'sending' } : prev);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to launch campaign.';
      setError(msg);
    } finally {
      setLaunching(false);
    }
  };

  const handleCancel = async () => {
    if (!campaign) return;
    setLaunching(true);
    try {
      const res = await tenantWebApi.post(`/campaigns/${campaign.id}/cancel`);
      const newStatus = res.data?.status || (campaign.status === 'scheduled' ? 'cancelled' : 'paused');
      setCampaign((prev) => prev ? { ...prev, status: newStatus } : prev);
    } catch {
      setError('Failed to cancel campaign.');
    } finally {
      setLaunching(false);
    }
  };

  const handleRetry = async () => {
    if (!campaign) return;
    setRetrying(true);
    setError('');
    try {
      await tenantWebApi.post(`/campaigns/${campaign.id}/retry`);
      setCampaign((prev) => prev ? { ...prev, status: 'sending' } : prev);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to retry campaign.');
    } finally {
      setRetrying(false);
    }
  };

  const handleDelete = async () => {
    if (!campaign) return;
    setDeleting(true);
    try {
      await tenantWebApi.delete(`/campaigns/${campaign.id}`);
      navigate('/broadcast');
    } catch {
      setError('Failed to delete campaign.');
    } finally {
      setDeleting(false);
      setShowDelete(false);
    }
  };
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isNew && !campaign && !loading) {
    return (
      <EmptyState
        title="Campaign not found"
        description={error}
        action={
          <Link to="/broadcast">
            <Button variant="outline">Back to Campaigns</Button>
          </Link>
        }
      />
    );
  }

  if (isNew) {
    const templateOptions = [
      { value: '', label: templates.length === 0 ? 'Loading templates from Meta...' : 'Select a WhatsApp template...' },
      ...(templates ?? []).map((t) => ({
        value: String(t.id),
        label: `${t.name} (${t.language || 'en'}) · [${(t.category || 'marketing').toUpperCase()}]`,
      })),
    ];

    const selectedTemplate = templates.find((t) => String(t.id) === String(formTemplateId));

    const filteredContactList = contacts.filter((c) => {
      if (!contactSearch.trim()) return true;
      const q = contactSearch.toLowerCase();
      return (c.name || '').toLowerCase().includes(q) || (c.phone || '').includes(q);
    });

    return (
      <div className="w-full space-y-6 pb-8">
        <div className="flex items-center gap-3">
          <Link to="/broadcast" className="text-gray-400 hover:text-gray-600">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Create Broadcast Campaign</h1>
            <p className="text-xs text-slate-400">Send WhatsApp approved template messages to your contacts</p>
          </div>
        </div>

        <Card>
          <div className="space-y-5">
            <Input
              label="Campaign Name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Summer Sale Announcement"
              required
            />

            <div>
              <Select
                label="WhatsApp Template"
                value={formTemplateId}
                onChange={(e) => setFormTemplateId(e.target.value)}
                options={templateOptions}
                required
              />

              {selectedTemplate && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white font-mono text-sm min-w-0 truncate">{selectedTemplate.name}</span>
                    <Badge color="green">META APPROVED</Badge>
                  </div>
                  {selectedTemplate.header_content && (
                    String(selectedTemplate.header_type || '').toLowerCase() === 'image' ? (
                      <img src={selectedTemplate.header_content} alt="Header" className="w-full max-h-40 object-cover rounded-lg border border-slate-700" />
                    ) : (
                      <div className="text-xs font-semibold text-slate-200">{selectedTemplate.header_content}</div>
                    )
                  )}
                  <div className="text-xs text-slate-200 whitespace-pre-line bg-slate-950 p-2.5 rounded-lg border border-slate-800 shadow-sm">
                    {selectedTemplate.body_text}
                  </div>
                  {selectedTemplate.footer_text && (
                    <div className="text-[11px] text-slate-400 italic">{selectedTemplate.footer_text}</div>
                  )}
                  {selectedTemplate.buttons && selectedTemplate.buttons.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedTemplate.buttons.map((b, idx) => (
                        <span key={idx} className="text-[10px] bg-slate-900 px-2 py-0.5 rounded border border-slate-700 text-slate-300 font-medium">
                          🔘 {b.text}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Audience Targeting Card */}
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <label className="block text-sm font-semibold text-white">Audience Targeting</label>
                  <p className="text-xs text-slate-400">Choose which contacts will receive this broadcast message</p>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-950/60 text-red-400 border border-red-800/80 w-fit">
                  🎯 {targetRecipients.length} Recipient{targetRecipients.length === 1 ? '' : 's'} Selected
                </span>
              </div>

              {/* Mode Selector Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAudienceType('all')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg transition ${
                    audienceType === 'all'
                      ? 'bg-red-600 text-white shadow-md shadow-red-600/30 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  👥 All Contacts ({contacts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceType('tag')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg transition ${
                    audienceType === 'tag'
                      ? 'bg-red-600 text-white shadow-md shadow-red-600/30 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  🏷️ Filter by Tag {uniqueTags.length > 0 && `(${uniqueTags.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudienceType('specific');
                    if (selectedContactIds.length === 0) {
                      selectAllContacts();
                    }
                  }}
                  className={`py-2 px-3 text-xs font-medium rounded-lg transition ${
                    audienceType === 'specific'
                      ? 'bg-red-600 text-white shadow-md shadow-red-600/30 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ☑️ Select Specific ({selectedContactIds.length})
                </button>
              </div>

              {/* All Contacts View */}
              {audienceType === 'all' && (
                <div className="p-3 bg-red-950/40 border border-red-800/80 rounded-xl text-xs text-red-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span>This broadcast will be sent to <strong>all {contacts.length} registered contacts</strong>.</span>
                  <span className="font-semibold text-white">{contacts.length} contacts</span>
                </div>
              )}

              {/* Tag Selector View */}
              {audienceType === 'tag' && (
                <div className="space-y-2 p-3 bg-slate-950 border border-slate-800 rounded-xl">
                  <span className="text-xs font-medium text-slate-300 block">Select a contact tag:</span>
                  {uniqueTags.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No tags found on contacts. Tag your contacts first or choose "All Contacts".</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {uniqueTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(tag)}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                            selectedTag === tag
                              ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                              : 'bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          #{tag} ({contacts.filter((c) => contactHasTag(c, tag)).length})
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedTag && (
                    <div className="text-xs text-emerald-400 font-medium pt-1">
                      ✅ Found <strong>{targetRecipients.length}</strong> contacts with tag <strong>#{selectedTag}</strong>
                    </div>
                  )}
                </div>
              )}

              {/* Specific Contacts Checklist View */}
              {audienceType === 'specific' && (
                <div className="space-y-2.5 p-3 bg-slate-950 border border-slate-800 rounded-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <input
                      type="text"
                      placeholder="Search contacts by name or phone..."
                      value={contactSearch}
                      onChange={(e) => setContactSearch(e.target.value)}
                      className="text-xs rounded-lg border border-slate-700 py-1.5 px-2.5 bg-slate-900 text-slate-100 placeholder-slate-500 flex-1 min-w-0 focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500"
                    />
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={selectAllContacts}
                        className="text-red-400 hover:underline font-semibold"
                      >
                        Select All
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={deselectAllContacts}
                        className="text-slate-400 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-800/80 bg-slate-900 rounded-lg border border-slate-800 p-2">
                    {filteredContactList.length === 0 ? (
                      <p className="text-xs text-slate-500 p-2 text-center">No contacts found</p>
                    ) : (
                      filteredContactList.map((contact) => (
                        <label
                          key={contact.id}
                          className="flex items-center justify-between p-1.5 hover:bg-slate-800/60 rounded cursor-pointer text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedContactIds.includes(contact.id)}
                              onChange={() => toggleContact(contact.id)}
                              className="rounded border-slate-700 bg-slate-950 text-red-600 focus:ring-red-500"
                            />
                            <span className="font-medium text-slate-200">{contact.name || 'Unnamed'}</span>
                            <span className="text-gray-400 font-mono">({contact.phone})</span>
                          </div>
                          {Array.isArray(contact.tags) && contact.tags.length > 0 && (
                            <div className="flex gap-1">
                              {contact.tags.map((t: any) => {
                                const tagText = typeof t === 'string' ? t : t?.name;
                                const tagKey = typeof t === 'string' ? t : (t?.id ?? tagText);
                                return (
                                  <Badge key={tagKey} color="blue">{tagText}</Badge>
                                );
                              })}
                            </div>
                          )}
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Schedule Option */}
            <div className="pt-2 border-t border-gray-100">
              <Input
                label="Schedule Send Time (optional)"
                type="datetime-local"
                value={formScheduledAt}
                onChange={(e) => setFormScheduledAt(e.target.value)}
                hint="Leave empty to launch immediately after creation"
              />
            </div>

            {formError && (
              <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700 font-medium border border-red-200">
                ⚠️ {formError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-gray-100">
              <Link to="/broadcast" className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full sm:w-auto">Cancel</Button>
              </Link>
              <Button onClick={handleCreate} loading={saving} className="w-full sm:w-auto">
                Create Broadcast Campaign
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const c = campaign!;
  const totalContacts = Number(c.total_contacts || c.progress?.total || (c as any).total_recipients || 0);
  const sentCount = Number(c.sent_count ?? c.progress?.sent ?? 0);
  const percent = totalContacts > 0 ? Math.min(100, Math.round((sentCount / totalContacts) * 100)) : (c.status === 'completed' ? 100 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/broadcast" className="text-gray-400 hover:text-gray-600 shrink-0">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-slate-100 truncate">{c.name}</h1>
          <Badge color={c.status === 'completed' ? 'active' : c.status === 'sending' ? 'trial' : 'pending'}>
            {c.status}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {c.status === 'draft' && (
            <Button onClick={handleLaunch} loading={launching} className="bg-red-600 hover:bg-red-700 text-white font-bold shadow">
              🚀 Launch Campaign Now
            </Button>
          )}
          {(c.status === 'sending' || c.status === 'running') && (
            <Button
              variant="danger"
              onClick={handleCancel}
              loading={launching}
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow"
            >
              ⏹ Stop Campaign
            </Button>
          )}
          {Number(c.failed_count || 0) > 0 && (
            <Button variant="outline" size="sm" onClick={handleRetry} loading={retrying}>
              🔁 Retry Failed
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={() => setShowDelete(true)}>
            🗑 Delete
          </Button>
          <Button variant="outline" size="sm" onClick={() => {
            tenantWebApi.get<any>(`/campaigns/${id}`, { params: { per_page: 200 } }).then((res) => {
              const raw = res.data;
              const refreshed = raw?.data?.campaign || raw?.campaign || raw?.data || raw;
              if (refreshed) setCampaign(refreshed);
              const recList = raw?.recipients?.data || raw?.recipients || [];
              setRecipients(Array.isArray(recList) ? recList : []);
            });
          }}>
            🔄 Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Campaign Info" className="lg:col-span-1">
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-slate-400">Template</span>
              <p className="font-medium text-slate-100">{c.template?.name || (templates.find((t) => t.id === c.template_id)?.name ?? c.template_id)}</p>
            </div>
            <div>
              <span className="text-slate-400">Scheduled At</span>
              <p className="font-medium text-slate-100">{c.scheduled_at ? formatDateTime(c.scheduled_at) : 'Immediate'}</p>
            </div>
            <div>
              <span className="text-slate-400">Started At</span>
              <p className="font-medium text-slate-100">{c.started_at ? formatDateTime(c.started_at) : '—'}</p>
            </div>
            <div>
              <span className="text-slate-400">Cost</span>
              <p className="font-medium text-slate-100">{formatCurrency(c.cost || 0)}</p>
            </div>
          </div>
        </Card>

        <Card title="Progress" className="lg:col-span-2">
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-slate-400">Progress</span>
                <span className="font-medium text-slate-100">
                  {sentCount} / {totalContacts} ({percent}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800">
                <div
                  className="h-2 rounded-full bg-red-600 transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <span className="text-xs text-slate-400">Sent</span>
                <p className="text-lg font-semibold text-slate-100">{formatNumber(c.sent_count || 0)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Delivered</span>
                <p className="text-lg font-semibold text-slate-100">{formatNumber(c.delivered_count || 0)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Read</span>
                <p className="text-lg font-semibold text-slate-100">{formatNumber(c.read_count || 0)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Failed</span>
                <p className="text-lg font-semibold text-red-400">{formatNumber(c.failed_count || 0)}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Recipient Delivery Log Table */}
      <Card title={`Recipients & Delivery Status (${totalContacts})`}>
        {/* Summary stats row */}
        {recipients.length > 0 && (
          <div className="flex flex-wrap gap-3 mb-4 text-xs">
            {(['sent','delivered','read','failed'] as const).map((st) => {
              const count = st === 'sent' ? (c.sent_count || 0) : st === 'delivered' ? (c.delivered_count || 0) : st === 'read' ? (c.read_count || 0) : (c.failed_count || 0);
              const color = st === 'failed' ? 'text-red-400' : st === 'read' ? 'text-emerald-400' : st === 'delivered' ? 'text-blue-400' : 'text-slate-300';
              return (
                <span key={st} className={`px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 font-semibold ${color} capitalize`}>
                  {st}: {count}
                </span>
              );
            })}
          </div>
        )}
        {recipients.some((r: any) => r.failure_reason?.includes('131042') || r.failure_reason?.toLowerCase().includes('payment')) && (
          <div className="mb-4 p-4 bg-red-950/70 border border-red-800/80 rounded-xl text-xs text-red-200 space-y-2">
            <div className="font-bold flex items-center gap-2 text-red-100 text-sm">
              <span>💳 Action Required: Meta Error 131042 (Payment Method Required)</span>
            </div>
            <p className="leading-relaxed">
              Meta (WhatsApp Cloud API) has blocked outbound template sending because a payment method is not attached to your WhatsApp Business Account.
              Even for approved utility templates, Meta requires a credit/debit card on file in Meta Business Manager to enable outbound messaging.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://business.facebook.com/billing_hub"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white shadow-sm"
              >
                Add Payment Card on Meta Billing Hub ↗
              </a>
              <a
                href="https://business.facebook.com/latest/whatsapp_manager/phone_numbers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                WhatsApp Manager Phone Numbers ↗
              </a>
            </div>
          </div>
        )}

        {Number(c.failed_count || 0) > 0 && recipients.some((r: any) => {
          const reason = (r.failure_reason || '').toLowerCase();
          return reason.includes('131026') || reason.includes('undeliverable') || reason.includes('not a valid whatsapp');
        }) && (
          <div className="mb-4 p-3.5 bg-amber-950/60 border border-amber-800/60 rounded-xl text-xs text-amber-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-300">
              <span>⚠️ WhatsApp Meta Delivery Tip</span>
            </div>
            <p>
              Meta Cloud API does not allow sending WhatsApp messages from your registered Business number to itself.
            </p>
            <p>
              👉 To test broadcasts successfully, add a <strong>different mobile number</strong> (e.g. your personal mobile phone) in <Link to="/contacts" className="underline font-bold text-amber-300">Contacts</Link> and select that contact for the broadcast.
            </p>
          </div>
        )}

        {recipients.length === 0 ? (
          <div className="text-center py-6 text-sm text-gray-400">
            No detailed recipient logs available yet. Click 🔄 Refresh to update.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Contact</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Delivery / Failure Details</th>
                  <th className="py-2.5 px-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {recipients.map((rec: any, idx: number) => {
                  const status = rec.status || 'pending';
                  const badgeColor =
                    status === 'delivered' || status === 'read'
                      ? 'green'
                      : status === 'sent'
                      ? 'blue'
                      : status === 'failed'
                      ? 'red'
                      : 'yellow';

                  return (
                    <tr key={rec.id || idx} className="hover:bg-slate-800/50 transition">
                      <td className="py-2.5 px-3 font-medium text-slate-100">
                        {rec.contact_name || rec.name || 'Recipient'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">
                        {rec.contact_phone || rec.phone || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge color={badgeColor as any}>
                          {status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        {status === 'failed' ? (
                          <span className="text-red-600 font-medium break-all">
                            {rec.failure_reason || 'Rejected by WhatsApp Meta API'}
                          </span>
                        ) : status === 'delivered' ? (
                          <span className="text-emerald-700">Delivered successfully</span>
                        ) : status === 'read' ? (
                          <span className="text-emerald-700">Read by recipient</span>
                        ) : status === 'sent' ? (
                          <span className="text-blue-700">Sent to WhatsApp</span>
                        ) : (
                          <span className="text-gray-400">In queue</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {rec.conversation_id && (
                          <Link
                            to={`/inbox/${rec.conversation_id}`}
                            className="text-xs text-sky-400 hover:text-sky-300 font-semibold underline"
                          >
                            View Messages →
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {c.status === 'draft' && (
        <div className="mb-4 p-3.5 bg-amber-950/60 border border-amber-800/60 rounded-xl text-xs text-amber-200 space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-amber-300">
            <span>⚠️ Before Launching</span>
          </div>
          <p>
            Meta Cloud API requires a payment method on your WhatsApp Business Account and does not allow sending messages from your business number to itself.
          </p>
          <p>
            👉 Add a payment card in Meta Billing and use a different recipient number to avoid delivery failures.
          </p>
        </div>
      )}

      {c.status === 'draft' && (
        <div className="flex flex-wrap justify-end gap-2">
          {error && <span className="text-sm text-red-600 mr-2 self-center">{error}</span>}
          <Button onClick={handleLaunch} loading={launching}>Launch Campaign</Button>
        </div>
      )}

      {(c.status === 'sending' || c.status === 'running') && (
        <div className="flex flex-wrap justify-end gap-2">
          {error && <span className="text-sm text-red-600 mr-2 self-center">{error}</span>}
          <Button variant="danger" onClick={handleCancel} loading={launching}>
            ⏹ Stop Campaign
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={showDelete}
        title="Delete Campaign"
        message="Are you sure you want to delete this campaign? This will remove the campaign and its delivery logs."
        confirmText={deleting ? 'Deleting...' : 'Delete'}
        danger={true}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  );
}
