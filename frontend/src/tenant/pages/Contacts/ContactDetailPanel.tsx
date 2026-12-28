import React, { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';

interface Props {
  contactId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}

export const ContactDetailPanel: React.FC<Props> = ({ contactId, onClose, onUpdated }) => {
  const [data, setData] = useState<any>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'details' | 'timeline'>('details');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!contactId) return;
    setLoading(true);
    Promise.all([
      tenantWebApi.get(`/contacts/${contactId}`),
      tenantWebApi.get(`/contacts/${contactId}/timeline`),
      tenantWebApi.get('/tags'),
    ])
      .then(([contactRes, timelineRes, tagsRes]) => {
        const c = contactRes.data?.contact;
        setData(contactRes.data);
        setName(c?.name || '');
        setPhone(c?.phone || '');
        setEmail(c?.email || '');

        const cfMap: Record<string, any> = {};
        (contactRes.data?.custom_fields || []).forEach((cf: any) => {
          cfMap[cf.field_key] = cf.value || '';
        });
        setCustomFieldValues(cfMap);

        setTimeline(timelineRes.data?.timeline || []);
        setAllTags(tagsRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, [contactId]);

  if (!contactId) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await tenantWebApi.patch(`/contacts/${contactId}`, {
        name,
        phone,
        email,
        custom_fields: customFieldValues,
      });
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOptOut = async () => {
    if (!data?.contact) return;
    const isOptedOut = data.contact.is_opted_out;
    const endpoint = isOptedOut ? `/contacts/${contactId}/opt-in` : `/contacts/${contactId}/opt-out`;
    await tenantWebApi.post(endpoint);
    setData((prev: any) => ({
      ...prev,
      contact: { ...prev.contact, is_opted_out: !isOptedOut },
    }));
    onUpdated();
  };

  const handleTagToggle = async (tagId: number, isAttached: boolean) => {
    await tenantWebApi.post(`/contacts/${contactId}/tags`, {
      tag_id: tagId,
      action: isAttached ? 'detach' : 'attach',
    });
    // refresh contact tags
    const refreshed = await tenantWebApi.get(`/contacts/${contactId}`);
    setData(refreshed.data);
    onUpdated();
  };

  const contact = data?.contact;
  const attachedTagIds = new Set((data?.tags || []).map((t: any) => t.id));

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-slate-900 shadow-2xl z-50 flex flex-col border-l border-slate-800 animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-red-600 text-white font-bold flex items-center justify-center text-sm shadow-md shadow-red-600/30">
            {contact?.name ? contact.name[0].toUpperCase() : 'U'}
          </div>
          <div>
            <h2 className="font-bold text-white text-base">{contact?.name || contact?.phone || 'Contact Details'}</h2>
            <p className="text-xs text-slate-400">{contact?.phone}</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800">
          ✕
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 px-4 bg-slate-950">
        <button
          onClick={() => setActiveTab('details')}
          className={`py-2.5 px-3 font-semibold text-xs border-b-2 transition-colors ${
            activeTab === 'details' ? 'border-red-600 text-red-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Contact Info & Custom Fields
        </button>
        <button
          onClick={() => setActiveTab('timeline')}
          className={`py-2.5 px-3 font-semibold text-xs border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'timeline' ? 'border-red-600 text-red-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Activity Timeline</span>
          <span className="bg-slate-800 text-slate-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold border border-slate-700">
            {timeline.length}
          </span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-slate-900">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-sm">Loading contact profile...</div>
        ) : activeTab === 'details' ? (
          <div className="space-y-5">
            {/* Opt-Out Status Callout */}
            <div className={`p-3.5 rounded-xl border flex items-center justify-between ${
              contact?.is_opted_out ? 'bg-red-950/40 border-red-800/80 text-red-300' : 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
            }`}>
              <div>
                <p className="text-xs font-bold">{contact?.is_opted_out ? '🔴 Opted-Out from WhatsApp' : '🟢 WhatsApp Subscribed'}</p>
                <p className="text-[11px] opacity-80 mt-0.5">
                  {contact?.is_opted_out ? 'Excluded from broadcasts and promotional campaigns.' : 'Active subscriber eligible for broadcasts.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleOptOut}
                className={`text-xs px-2.5 py-1 rounded-lg font-semibold border transition-all ${
                  contact?.is_opted_out
                    ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-700'
                    : 'bg-red-950/80 text-red-300 border-red-800 hover:bg-red-900/60'
                }`}
              >
                {contact?.is_opted_out ? 'Opt Back In' : 'Opt Out'}
              </button>
            </div>

            {/* Standard Fields */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Contact Profile</label>
              <div>
                <label className="text-xs text-slate-400 font-medium">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-sm border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 mt-1 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 font-medium">WhatsApp Phone (E.164)</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-sm font-mono border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 mt-1 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 font-medium">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-sm border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 mt-1 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
            </div>

            {/* Tags Picker */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map((tag: any) => {
                  const isAttached = attachedTagIds.has(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleTagToggle(tag.id, isAttached)}
                      className={`text-xs px-2.5 py-1 rounded-full font-medium transition-all ${
                        isAttached
                          ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-750 border border-slate-700'
                      }`}
                    >
                      {isAttached ? '✓ ' : '+ '}{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Custom Fields */}
            {(data?.custom_fields || []).length > 0 && (
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Custom Attributes</label>
                {data.custom_fields.map((cf: any) => (
                  <div key={cf.id}>
                    <label className="text-xs text-slate-400 font-medium">{cf.field_label}</label>
                    {cf.field_type === 'dropdown' ? (
                      <select
                        value={customFieldValues[cf.field_key] || ''}
                        onChange={(e) => setCustomFieldValues({ ...customFieldValues, [cf.field_key]: e.target.value })}
                        className="w-full text-sm border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 mt-1 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      >
                        <option value="">Select option...</option>
                        {(typeof cf.dropdown_options === 'string' ? JSON.parse(cf.dropdown_options) : cf.dropdown_options || []).map((opt: string) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={cf.field_type === 'number' ? 'number' : cf.field_type === 'date' ? 'date' : 'text'}
                        value={customFieldValues[cf.field_key] || ''}
                        onChange={(e) => setCustomFieldValues({ ...customFieldValues, [cf.field_key]: e.target.value })}
                        className="w-full text-sm border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 mt-1 focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Timeline Feed */
          <div className="space-y-4">
            {timeline.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">No activity recorded for this contact yet.</div>
            ) : (
              <div className="relative pl-6 space-y-4 border-l-2 border-slate-800">
                {timeline.map((item, idx) => {
                  const isMessage = item.type === 'message';
                  return (
                    <div key={idx} className="relative group">
                      {/* Timeline dot */}
                      <span className={`absolute -left-[31px] top-1 h-4 w-4 rounded-full border-2 border-slate-900 shadow-sm flex items-center justify-center text-[8px] ${
                        isMessage ? (item.direction === 'inbound' ? 'bg-emerald-500 text-white' : 'bg-red-600 text-white shadow-sm shadow-red-600/50') : 'bg-purple-600 text-white'
                      }`}>
                        {isMessage ? '💬' : '📝'}
                      </span>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 shadow-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-semibold text-white">
                            {isMessage ? (item.direction === 'inbound' ? 'Customer Message' : 'Outbound Message') : `Internal Note by ${item.data?.agent || 'Agent'}`}
                          </span>
                          <span>{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 whitespace-pre-wrap leading-relaxed">
                          {isMessage ? (item.data?.text || item.data?.message || JSON.stringify(item.data)) : item.data?.note}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {activeTab === 'details' && (
        <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-xs font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 shadow-md shadow-red-600/30 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </div>
  );
};
