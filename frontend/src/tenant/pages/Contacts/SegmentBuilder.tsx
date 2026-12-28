import React, { useState } from 'react';
import { tenantWebApi } from '@/shared/utils/api';

interface Rule {
  field: string;
  op: string;
  value: any;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const SegmentBuilder: React.FC<Props> = ({ open, onClose, onSuccess }) => {
  const [name, setName] = useState('');
  const [rules, setRules] = useState<Rule[]>([
    { field: 'tag', op: 'equals', value: '' },
  ]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleAddRule = () => {
    setRules([...rules, { field: 'tag', op: 'equals', value: '' }]);
  };

  const handleRemoveRule = (idx: number) => {
    setRules(rules.filter((_, i) => i !== idx));
  };

  const handleRuleChange = (idx: number, key: keyof Rule, val: any) => {
    const updated = [...rules];
    updated[idx] = { ...updated[idx], [key]: val };
    setRules(updated);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await tenantWebApi.post('/segments', {
        name: name.trim(),
        rules,
      });
      onSuccess();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-5 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white">Create Audience Segment</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Segment Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Active VIP Leads (Last 30 Days)"
              className="w-full text-sm border border-slate-700 bg-slate-950 text-slate-100 rounded-lg px-3 py-2 focus:ring-2 focus:ring-red-500 focus:border-red-500"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Filter Rules (AND Logic):</label>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {rules.map((rule, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-slate-950 border border-slate-800 p-2.5 rounded-xl text-xs">
                  <select
                    value={rule.field}
                    onChange={(e) => handleRuleChange(idx, 'field', e.target.value)}
                    className="border border-slate-700 rounded-lg px-2 py-1.5 bg-slate-900 text-slate-200 focus:border-red-500"
                  >
                    <option value="tag">Contact Tag</option>
                    <option value="last_contacted_at">Last Contacted</option>
                    <option value="source">Signup Source</option>
                  </select>

                  <select
                    value={rule.op}
                    onChange={(e) => handleRuleChange(idx, 'op', e.target.value)}
                    className="border border-slate-700 rounded-lg px-2 py-1.5 bg-slate-900 text-slate-200 focus:border-red-500"
                  >
                    {rule.field === 'last_contacted_at' ? (
                      <option value="within_days">Within last N days</option>
                    ) : (
                      <option value="equals">Equals</option>
                    )}
                  </select>

                  <input
                    type={rule.field === 'last_contacted_at' ? 'number' : 'text'}
                    value={rule.value}
                    onChange={(e) => handleRuleChange(idx, 'value', e.target.value)}
                    placeholder={rule.field === 'last_contacted_at' ? 'e.g. 30' : 'Value e.g. VIP'}
                    className="flex-1 border border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-900 text-slate-200 focus:border-red-500"
                    required
                  />

                  {rules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(idx)}
                      className="text-slate-400 hover:text-red-400 p-1"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddRule}
              className="text-xs font-bold text-red-400 hover:text-red-300"
            >
              + Add Another Rule
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 text-xs font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 shadow-md shadow-red-600/30 disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Save Segment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
