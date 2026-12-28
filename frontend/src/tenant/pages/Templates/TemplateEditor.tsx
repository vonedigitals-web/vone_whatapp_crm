import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';
import { TEMPLATE_CATEGORIES } from '@/shared/utils/constants';
import type { Template } from '@/shared/types';

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'en_US', label: 'English (US)' },
  { value: 'hi', label: 'Hindi' },
  { value: 'es', label: 'Spanish' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'ar', label: 'Arabic' },
  { value: 'ja', label: 'Japanese' },
  { value: 'zh', label: 'Chinese' },
];

const HEADER_TYPE_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'text', label: 'Text' },
  { value: 'image', label: 'Image' },
  { value: 'video', label: 'Video' },
  { value: 'document', label: 'Document' },
];

const CATEGORY_OPTIONS = TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }));

const VARIABLE_REGEX = /\{\{(\w+)\}\}/g;

const VARIABLE_SUGGESTIONS = [
  { num: '1', label: 'Customer Name', sample: 'Rahul Sharma', phrase: 'Hello {{1}}, ' },
  { num: '2', label: 'Order # / Item', sample: '#ORD-9821', phrase: 'your order {{2}} ' },
  { num: '3', label: 'Date / Time', sample: 'Tomorrow at 4 PM', phrase: 'is confirmed for {{3}}. ' },
  { num: '4', label: 'Amount / Price', sample: '₹1,499', phrase: 'Total amount is {{4}}. ' },
  { num: '5', label: 'Company / Brand', sample: 'My Store', phrase: 'Thank you for choosing {{5}}!' },
  { num: '6', label: 'Discount Code', sample: 'SAVE30', phrase: 'Use promo code {{6}} at checkout. ' },
];

const SAMPLE_SNIPPETS = [
  { label: '👋 Greeting', text: 'Hello {{1}}, ' },
  { label: '📦 Order Status', text: 'your order {{2}} is confirmed! ' },
  { label: '📅 Schedule/Date', text: 'Estimated delivery: {{3}}. ' },
  { label: '💰 Amount', text: 'Total amount is {{4}}. ' },
  { label: '🏢 Brand Signoff', text: 'Thank you from {{5}}!' },
];

const DEMO_TEMPLATES = [
  {
    label: '🛒 Order Update',
    name: 'order_status_update',
    category: 'utility',
    header_type: 'none',
    header_content: '',
    body_text: 'Hello {{1}}, your order {{2}} has been confirmed! Estimated delivery date is {{3}}. Total amount: {{4}}.',
    footer_text: 'Thank you for shopping with us!',
    samples: { '1': 'Rahul Sharma', '2': '#ORD-9821', '3': 'Tomorrow, 5 PM', '4': '₹1,250' },
    buttons: [
      { type: 'URL', text: 'Track Order', url: 'https://example.com/track' },
      { type: 'QUICK_REPLY', text: 'Support' },
    ],
  },
  {
    label: '🎉 Special Discount',
    name: 'festive_discount_offer',
    category: 'marketing',
    header_type: 'image',
    header_content: '',
    body_text: 'Hi {{1}}! 🎉 Exclusive offer for you: Get {{2}}% OFF on all {{3}} items this weekend! Use promo code {{4}} at checkout.',
    footer_text: 'Reply STOP to unsubscribe',
    samples: { '1': 'Pooja', '2': '30', '3': 'New Arrival', '4': 'SAVE30' },
    buttons: [
      { type: 'URL', text: 'Claim Discount', url: 'https://example.com/shop' },
      { type: 'QUICK_REPLY', text: 'Not Interested' },
    ],
  },
  {
    label: '📅 Appointment Reminder',
    name: 'appointment_reminder',
    category: 'utility',
    header_type: 'none',
    header_content: '',
    body_text: 'Dear {{1}}, this is a friendly reminder for your upcoming appointment on {{2}} at {{3}} with {{4}}. Please arrive 10 minutes early.',
    footer_text: 'Contact us if you wish to reschedule',
    samples: { '1': 'Vikram', '2': 'Friday, Sep 20', '3': '11:00 AM', '4': 'Dr. Sharma' },
    buttons: [
      { type: 'QUICK_REPLY', text: 'Confirm' },
      { type: 'QUICK_REPLY', text: 'Reschedule' },
    ],
  },
  {
    label: '💳 Payment Reminder',
    name: 'payment_due_alert',
    category: 'utility',
    header_type: 'none',
    header_content: '',
    body_text: 'Hello {{1}}, your invoice {{2}} for amount {{3}} is due on {{4}}. Please click below to complete your payment securely.',
    footer_text: 'Please ignore if already paid',
    samples: { '1': 'Amit Patel', '2': 'INV-2026-44', '3': '₹4,500', '4': '25th Sep' },
    buttons: [
      { type: 'URL', text: 'Pay Invoice Now', url: 'https://example.com/pay' },
    ],
  },
];

export default function TemplateEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');
  const [category, setCategory] = useState('marketing');
  const [headerType, setHeaderType] = useState('none');
  const [headerContent, setHeaderContent] = useState('');
  const [headerFile, setHeaderFile] = useState<File | null>(null);
  const [headerFilePreview, setHeaderFilePreview] = useState<string>('');
  const [bodyText, setBodyText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [buttons, setButtons] = useState<any[]>([]);

  const [detectedVars, setDetectedVars] = useState<string[]>([]);
  const [sampleValues, setSampleValues] = useState<Record<string, string>>({
    '1': 'Rahul Sharma',
    '2': '#ORD-9821',
    '3': 'Tomorrow at 4 PM',
    '4': '₹1,499',
    '5': 'Acme Store',
    '6': 'SAVE30',
  });
  const [previewMode, setPreviewMode] = useState<'sample' | 'raw'>('sample');

  useEffect(() => {
    if (headerFile) {
      const url = URL.createObjectURL(headerFile);
      setHeaderFilePreview(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setHeaderFilePreview('');
    }
  }, [headerFile]);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }
    setLoading(true);
    tenantWebApi
      .get<Template | any>(`/templates/${id}`)
      .then((res) => {
        const t = res.data?.data || res.data;
        if (t) {
          setName(t.name || '');
          setLanguage(t.language || 'en');
          setCategory((t.category || 'marketing').toLowerCase());
          setHeaderType((t.header_type || 'none').toLowerCase());
          setHeaderContent(t.header_content || '');
          setBodyText(t.body_text || '');
          setFooterText(t.footer_text || '');
          setButtons(Array.isArray(t.buttons) ? t.buttons : []);
        }
      })
      .catch((err) => setError(err.response?.data?.error || err.response?.data?.message || 'Could not load template.'))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  useEffect(() => {
    const matches = new Set<string>();
    let match;
    while ((match = VARIABLE_REGEX.exec(bodyText)) !== null) {
      matches.add(match[1]);
    }
    const varList = Array.from(matches);
    setDetectedVars(varList);
    
    // Auto-populate default sample values for any newly detected variables
    setSampleValues((prev) => {
      const updated = { ...prev };
      varList.forEach((v) => {
        if (!updated[v]) {
          const sug = VARIABLE_SUGGESTIONS.find((s) => s.num === v);
          updated[v] = sug ? sug.sample : `Sample ${v}`;
        }
      });
      return updated;
    });
  }, [bodyText]);

  const insertVariable = (varNum: string, defaultSample?: string, defaultPhrase?: string, asPhrase?: boolean) => {
    setBodyText((prev) => {
      const trimmed = prev.trim();
      if ((!trimmed || asPhrase) && defaultPhrase) {
        if (!trimmed) return defaultPhrase;
        const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
        return prev + (needsSpace ? ' ' : '') + defaultPhrase;
      }
      if (!prev) return `{{${varNum}}}`;
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return prev + (needsSpace ? ' ' : '') + `{{${varNum}}}`;
    });
    if (defaultSample) {
      setSampleValues((prev) => ({
        ...prev,
        [varNum]: prev[varNum] || defaultSample,
      }));
    }
  };

  const loadDemoTemplate = (demo: typeof DEMO_TEMPLATES[0]) => {
    if (isNew) {
      setName(demo.name);
    }
    setCategory(demo.category);
    setHeaderType(demo.header_type);
    setHeaderContent(demo.header_content);
    setBodyText(demo.body_text);
    setFooterText(demo.footer_text);
    setButtons(demo.buttons || []);
    setSampleValues((prev) => ({ ...prev, ...demo.samples }));
  };

  const renderFormattedBody = (text: string) => {
    if (!text) {
      return <span className="text-gray-400 italic">Your message body text will appear here...</span>;
    }
    const parts = text.split(/(\{\{\w+\}\})/g);
    return parts.map((part, index) => {
      const match = part.match(/^\{\{(\w+)\}\}$/);
      if (match) {
        const varKey = match[1];
        if (previewMode === 'sample') {
          const val = sampleValues[varKey] || `[Sample ${varKey}]`;
          return (
            <span
              key={index}
              className="inline-block rounded bg-amber-100/90 px-1.5 py-0.5 text-xs font-semibold text-amber-900 mx-0.5 border border-amber-300 shadow-2xs"
              title={`Dynamic Meta Variable {{${varKey}}}`}
            >
              {val}
            </span>
          );
        } else {
          return (
            <span
              key={index}
              className="inline-block rounded bg-emerald-100 px-1 py-0.5 text-xs font-semibold text-emerald-800 mx-0.5 border border-emerald-200"
            >
              {part}
            </span>
          );
        }
      }
      return <span key={index}>{part}</span>;
    });
  };

  const handleSave = async () => {
    const cleanName = name.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    if (!cleanName) {
      setError('Template name is required (letters, numbers, and underscores only).');
      return;
    }
    if (!bodyText.trim()) {
      setError('Body text is required.');
      return;
    }

    const isMedia = ['image', 'video', 'document'].includes(headerType.toLowerCase());
    if (isMedia && isNew && !headerFile && !headerContent) {
      setError(`Please upload a media file for the ${headerType} header.`);
      return;
    }

    // Validate phone buttons before submission
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (b.type === 'PHONE_NUMBER') {
        const raw = (b.phone_number || '').trim();
        const digits = raw.replace(/\D/g, '');
        if (!digits || digits.length < 7) {
          setError(`Button #${i + 1} ("${b.text || 'Phone Call'}") requires a valid phone number with country code (e.g. +91 99661 92920).`);
          return;
        }
      }
    }

    const preparedButtons = buttons.map(b => {
      if (b.type === 'PHONE_NUMBER') {
        const raw = (b.phone_number || '').trim();
        const digits = raw.replace(/\D/g, '');
        let formatted = '+' + digits;
        if (!raw.startsWith('+')) {
          if (digits.length === 10) formatted = '+91' + digits;
          else if (digits.length === 11 && digits.startsWith('0')) formatted = '+91' + digits.substring(1);
          else if (digits.length === 12 && digits.startsWith('91')) formatted = '+' + digits;
        }
        return { ...b, phone_number: formatted };
      }
      return b;
    });

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      let res;
      if (isMedia && headerFile) {
        const formData = new FormData();
        formData.append('name', cleanName);
        formData.append('language', language);
        formData.append('category', category);
        formData.append('header_type', headerType.toLowerCase());
        formData.append('body_text', bodyText);
        if (footerText) formData.append('footer_text', footerText);
        formData.append('header_file', headerFile);
        formData.append('buttons', JSON.stringify(preparedButtons));
        if (Object.keys(sampleValues).length > 0) {
          formData.append('samples', JSON.stringify(sampleValues));
        }
        
        if (isNew) {
          res = await tenantWebApi.post('/templates', formData);
        } else {
          formData.append('_method', 'PUT');
          res = await tenantWebApi.post(`/templates/${id}`, formData);
        }
      } else {
        const payload = {
          name: cleanName,
          language,
          category,
          header_type: headerType.toLowerCase(),
          header_content: headerType.toLowerCase() !== 'none' ? headerContent : undefined,
          body_text: bodyText,
          footer_text: footerText || undefined,
          buttons: preparedButtons,
          samples: Object.keys(sampleValues).length > 0 ? sampleValues : undefined,
        };
        if (isNew) {
          res = await tenantWebApi.post('/templates', payload);
        } else {
          res = await tenantWebApi.put(`/templates/${id}`, payload);
        }
      }
      
      setSuccess(res.data?.message || (isNew ? 'Template saved and submitted directly to Meta for review!' : 'Template updated successfully!'));
      setTimeout(() => navigate('/templates'), 1800);
    } catch (err: any) {
      const respData = err.response?.data;
      let msg = respData?.error || respData?.message || 'Failed to submit template to Meta.';
      if (respData?.errors && typeof respData.errors === 'object') {
        const firstErrorKey = Object.keys(respData.errors)[0];
        if (firstErrorKey && Array.isArray(respData.errors[firstErrorKey])) {
          msg = respData.errors[firstErrorKey][0];
        }
      }
      setError(msg);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/templates" className="text-slate-400 hover:text-slate-200">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-slate-100">
            {isNew ? 'New Template' : 'Edit Template'}
          </h1>
        </div>

        {/* Quick Starters Bar */}
        {isNew && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-400">💡 Quick Starters:</span>
            {DEMO_TEMPLATES.map((demo) => (
              <button
                key={demo.name}
                type="button"
                onClick={() => loadDemoTemplate(demo)}
                className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 shadow-2xs transition hover:border-red-500 hover:bg-red-950/40 hover:text-red-300"
                title="Click to load this starter template with sample variables"
              >
                {demo.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Card title="Template Details">
            <div className="space-y-4">
              <Input
                label="Template Name"
                value={name}
                onChange={(e) => setName(e.target.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''))}
                placeholder="e.g. order_confirmation"
                disabled={!isNew}
                hint={!isNew ? 'Template names cannot be changed after creation.' : 'Lowercase letters, numbers, and underscores only. Automatically submitted to Meta on save.'}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  options={LANGUAGE_OPTIONS}
                />
                <Select
                  label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={CATEGORY_OPTIONS}
                />
              </div>
              <Select
                label="Header Type"
                value={headerType}
                onChange={(e) => {
                  setHeaderType(e.target.value);
                  if (e.target.value === 'none') {
                    setHeaderFile(null);
                    setHeaderContent('');
                  }
                }}
                options={HEADER_TYPE_OPTIONS}
              />
              {headerType.toLowerCase() === 'text' && (
                <Input
                  label="Header Text"
                  value={headerContent}
                  onChange={(e) => setHeaderContent(e.target.value)}
                  placeholder="Header text (e.g. Special Announcement)"
                />
              )}
              {['image', 'video', 'document'].includes(headerType.toLowerCase()) && (
                <div className="w-full">
                  <label className="mb-1 block text-sm font-medium text-slate-300">Upload Media</label>
                  <input
                    type="file"
                    accept={headerType.toLowerCase() === 'image' ? 'image/*' : headerType.toLowerCase() === 'video' ? 'video/*' : '*/*'}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setHeaderFile(e.target.files[0]);
                      }
                    }}
                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-300 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-red-950/60 file:text-red-300 hover:file:bg-red-900/60"
                  />
                  {headerContent && !headerFile && (
                    <p className="mt-1 text-xs text-red-400">Current media is set. You can upload a new one to replace it.</p>
                  )}
                </div>
              )}

              {/* Body Text Editor */}
              <div className="w-full space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-slate-300">Body Text</label>
                  <span className="text-[11px] text-slate-400">Insert variables like <code className="bg-slate-800 px-1 py-0.5 rounded text-red-400 font-mono">{'{{1}}'}</code>, <code className="bg-slate-800 px-1 py-0.5 rounded text-red-400 font-mono">{'{{2}}'}</code></span>
                </div>

                {/* Quick Sample Sentences Toolbar */}
                <div className="flex items-center gap-1.5 flex-wrap p-2 bg-slate-950 rounded-lg border border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400">Sample Phrases:</span>
                  {SAMPLE_SNIPPETS.map((snip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setBodyText((prev) => {
                          if (!prev) return snip.text;
                          const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
                          return prev + (needsSpace ? ' ' : '') + snip.text;
                        });
                      }}
                      className="rounded bg-slate-900 hover:bg-red-950/40 hover:text-red-300 hover:border-red-800/80 border border-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300 transition shadow-2xs"
                    >
                      {snip.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setBodyText('Hello {{1}}, your order {{2}} has been confirmed! Estimated delivery date is {{3}}. Total amount is {{4}}. Thank you from {{5}}!');
                    }}
                    className="rounded bg-red-950/60 hover:bg-red-900/60 border border-red-800/80 px-2 py-0.5 text-[11px] font-bold text-red-300 transition shadow-2xs"
                  >
                    ✨ Fill Full Demo Message
                  </button>
                </div>

                <textarea
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  rows={6}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 px-3 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 font-normal"
                  placeholder="Hello {{1}}, your order {{2}} of {{3}} is confirmed!"
                />
                {detectedVars.length > 0 && (
                  <div className="flex items-center flex-wrap gap-1.5 p-2 bg-red-950/30 rounded-md border border-red-900/40">
                    <span className="text-xs font-semibold text-red-300">Detected Meta Variables:</span>
                    {detectedVars.map((v) => (
                      <span key={v} className="inline-flex items-center gap-1 rounded-full bg-red-950/70 px-2 py-0.5 text-xs font-medium text-red-300 border border-red-800/80">
                        <span>{`{{${v}}}`}</span>
                        {sampleValues[v] && <span className="text-slate-400 font-sans font-normal text-[11px]">({sampleValues[v]})</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <Input
                label="Footer Text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="Optional footer text (e.g. Reply STOP to unsubscribe)"
              />

              {/* Buttons Editor */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">Interactive Buttons</label>
                  <button
                    type="button"
                    onClick={() => {
                      if (buttons.length < 3) {
                        setButtons([...buttons, { type: 'QUICK_REPLY', text: 'Quick Reply' }]);
                      }
                    }}
                    disabled={buttons.length >= 3}
                    className="text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-40"
                  >
                    + Add Button (Max 3)
                  </button>
                </div>
                {buttons.map((btn, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                    <select
                      value={btn.type}
                      onChange={(e) => {
                        const updated = [...buttons];
                        const newType = e.target.value;
                        updated[idx].type = newType;
                        if (newType === 'PHONE_NUMBER') {
                          if (!updated[idx].text || updated[idx].text === 'Action') {
                            updated[idx].text = 'Call Us';
                          }
                          if (!updated[idx].phone_number) {
                            updated[idx].phone_number = '+91 ';
                          }
                        } else if (newType === 'URL') {
                          if (!updated[idx].text || updated[idx].text === 'Action') {
                            updated[idx].text = 'Visit Website';
                          }
                        }
                        setButtons(updated);
                      }}
                      className="border border-slate-700 rounded p-1.5 bg-slate-900 text-slate-200 text-xs focus:border-red-500 focus:outline-none"
                    >
                      <option value="QUICK_REPLY">Quick Reply</option>
                      <option value="URL">Website URL</option>
                      <option value="PHONE_NUMBER">Phone Call</option>
                    </select>
                    <input
                      type="text"
                      value={btn.text}
                      onChange={(e) => {
                        const updated = [...buttons];
                        updated[idx].text = e.target.value;
                        setButtons(updated);
                      }}
                      placeholder="Button Label"
                      className="w-36 border border-slate-700 rounded p-1.5 bg-slate-900 text-slate-100 placeholder-slate-500 text-xs focus:border-red-500 focus:outline-none"
                    />
                    {btn.type === 'URL' && (
                      <div className="flex-1 flex flex-col">
                        <input
                          type="url"
                          value={btn.url || ''}
                          onChange={(e) => {
                            const updated = [...buttons];
                            updated[idx].url = e.target.value;
                            setButtons(updated);
                          }}
                          placeholder="https://example.com"
                          className="w-full border border-slate-700 rounded p-1.5 bg-slate-900 text-slate-100 placeholder-slate-500 text-xs focus:border-red-500 focus:outline-none font-mono"
                        />
                        {/(wa\.me|whatsapp\.com)/i.test(btn.url || '') && (
                          <span className="text-[10px] text-amber-400 mt-0.5 font-medium">
                            ⚡ Auto-Routed: Meta forbids direct whatsapp.com links in buttons. Our CRM will automatically route this via your verified domain redirect so Meta approves it! (Or you can paste the channel link directly in Body Text).
                          </span>
                        )}
                      </div>
                    )}
                    {btn.type === 'PHONE_NUMBER' && (
                      <div className="flex-1 flex flex-col">
                        <input
                          type="tel"
                          value={btn.phone_number || ''}
                          onChange={(e) => {
                            const updated = [...buttons];
                            updated[idx].phone_number = e.target.value;
                            setButtons(updated);
                          }}
                          placeholder="+91 99661 92920"
                          className="w-full border border-slate-700 rounded p-1.5 bg-slate-900 text-slate-100 placeholder-slate-500 text-xs focus:border-red-500 focus:outline-none font-mono"
                        />
                        <span className="text-[10px] text-slate-400 mt-0.5">Include country code (e.g. +91...)</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setButtons(buttons.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-red-400 px-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {error && (
            <div className="rounded-md bg-red-950/60 border border-red-800/80 px-3 py-2 text-sm text-red-300">{error}</div>
          )}
          {success && (
            <div className="rounded-md bg-emerald-950/60 border border-emerald-800/80 px-3 py-2 text-sm text-emerald-300">{success}</div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Link to="/templates" className="w-full sm:w-auto">
              <Button variant="secondary" className="w-full sm:w-auto">Cancel</Button>
            </Link>
            <Button onClick={handleSave} loading={saving} className="w-full sm:w-auto">
              Save Template
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {/* Variable Helper Card */}
          <Card title="Variable Helper">
            <p className="mb-2 text-xs text-slate-400">
              Meta WhatsApp requires numbered variables <code className="font-mono text-red-400 font-semibold bg-slate-800 px-1 py-0.5 rounded">{'{{1}}'}</code>, <code className="font-mono text-red-400 font-semibold bg-slate-800 px-1 py-0.5 rounded">{'{{2}}'}</code>. Click any field below to insert it:
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {VARIABLE_SUGGESTIONS.map((v) => (
                <button
                  key={v.num}
                  type="button"
                  onClick={() => insertVariable(v.num, v.sample, v.phrase)}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-left text-xs transition hover:border-red-500 hover:bg-red-950/30 hover:shadow-2xs group"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-red-400 bg-red-950/70 border border-red-900/60 px-1.5 py-0.5 rounded text-[11px] group-hover:bg-red-600 group-hover:text-white transition">
                      {`{{${v.num}}}`}
                    </span>
                    <div>
                      <div className="font-medium text-slate-200 text-xs">{v.label}</div>
                      <div className="text-[10px] text-slate-500 font-mono">Demo: {v.phrase}</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono group-hover:text-red-400">
                    + Insert
                  </span>
                </button>
              ))}
            </div>
          </Card>

          {/* Sample Values Customizer Card */}
          {detectedVars.length > 0 && (
            <Card title="Preview Sample Values">
              <p className="mb-2 text-[11px] text-slate-400">
                Edit demo data below to see how this message looks when delivered to a real customer:
              </p>
              <div className="space-y-2">
                {detectedVars.map((v) => (
                  <div key={v} className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-red-300 bg-red-950/70 border border-red-900/60 px-2 py-1 rounded min-w-[50px] text-center shrink-0">
                      {`{{${v}}}`}
                    </span>
                    <input
                      type="text"
                      value={sampleValues[v] || ''}
                      onChange={(e) => setSampleValues({ ...sampleValues, [v]: e.target.value })}
                      placeholder={`Sample value for {{${v}}}`}
                      className="flex-1 rounded border border-slate-700 px-2 py-1 text-xs focus:border-red-500 focus:outline-none bg-slate-950 text-slate-100 placeholder-slate-500"
                    />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* WhatsApp Live Preview Card */}
          <Card title="WhatsApp Live Preview">
            {/* View Mode Toggle */}
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
              <span className="text-xs font-semibold text-slate-400">Preview Mode:</span>
              <div className="flex rounded-md bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-medium text-slate-400">
                <button
                  type="button"
                  onClick={() => setPreviewMode('sample')}
                  className={`px-2.5 py-1 rounded transition ${previewMode === 'sample' ? 'bg-red-600 text-white shadow-xs font-bold' : 'hover:text-slate-200'}`}
                >
                  👤 Customer View
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('raw')}
                  className={`px-2.5 py-1 rounded transition ${previewMode === 'raw' ? 'bg-red-600 text-white shadow-xs font-bold' : 'hover:text-slate-200'}`}
                >
                  🏷️ Meta Tags
                </button>
              </div>
            </div>

            {/* Realistic WhatsApp Chat Device Screen */}
            <div className="overflow-hidden rounded-xl border border-slate-800 shadow-md bg-[#ECE5DD]">
              {/* WhatsApp Chat Top Header Bar */}
              <div className="flex items-center gap-2 bg-[#075E54] px-3 py-2.5 text-white">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white shadow-inner">
                  💬
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-xs font-semibold leading-tight text-white">
                    {name ? name : 'WhatsApp Template'}
                  </h4>
                  <p className="text-[10px] text-emerald-100 leading-tight">Official Business Account</p>
                </div>
                <div className="flex items-center gap-2 text-white/80">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                  </svg>
                </div>
              </div>

              {/* Chat Message Area */}
              <div 
                className="p-3 min-h-[260px] flex flex-col justify-start"
                style={{
                  backgroundImage: 'radial-gradient(rgba(0,0,0,0.04) 1px, transparent 0)',
                  backgroundSize: '16px 16px',
                }}
              >
                {/* Date separator pill */}
                <div className="mb-3 flex justify-center">
                  <span className="rounded-full bg-white/80 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-medium text-gray-600 shadow-sm border border-gray-200/50">
                    Today
                  </span>
                </div>

                {/* Message Bubble Card */}
                <div className="w-full max-w-[320px] self-start rounded-lg bg-white p-2.5 shadow-sm border border-gray-200/70 space-y-2">
                  {/* Media / Text Header */}
                  {headerType.toLowerCase() === 'image' && (
                    <div className="overflow-hidden rounded-md border border-gray-100 bg-gray-50">
                      {headerFilePreview || headerContent ? (
                        <img
                          src={headerFilePreview || headerContent}
                          alt="Template Header Preview"
                          className="w-full max-h-48 object-cover rounded-md"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center py-6 text-gray-400">
                          <svg className="w-8 h-8 mb-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span className="text-xs font-medium text-gray-500">Image Header</span>
                          <span className="text-[10px] text-gray-400">Upload an image file on the left</span>
                        </div>
                      )}
                    </div>
                  )}

                  {headerType.toLowerCase() === 'video' && (
                    <div className="overflow-hidden rounded-md bg-gray-900 text-white">
                      {headerFilePreview || headerContent ? (
                        <video src={headerFilePreview || headerContent} controls className="w-full max-h-48 object-cover rounded-md" />
                      ) : (
                        <div className="flex flex-col items-center justify-center py-6 text-gray-300">
                          <svg className="w-8 h-8 mb-1 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z"/>
                          </svg>
                          <span className="text-xs font-medium">Video Header</span>
                        </div>
                      )}
                    </div>
                  )}

                  {headerType.toLowerCase() === 'document' && (
                    <div className="flex items-center gap-2 rounded-md bg-amber-50 p-2.5 border border-amber-200/60 text-amber-900">
                      <svg className="w-6 h-6 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{headerFile ? headerFile.name : 'Document.pdf'}</p>
                        <p className="text-[10px] text-amber-700">PDF Document</p>
                      </div>
                    </div>
                  )}

                  {headerType.toLowerCase() === 'text' && headerContent && (
                    <div className="font-bold text-gray-900 text-sm">
                      {headerContent}
                    </div>
                  )}

                  {/* Body Content */}
                  <div className="text-[13px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                    {renderFormattedBody(bodyText)}
                  </div>

                  {/* Footer Content */}
                  {footerText && (
                    <div className="text-[11px] text-gray-500 font-normal border-t border-gray-100 pt-1">
                      {footerText}
                    </div>
                  )}

                  {/* Timestamp & double ticks */}
                  <div className="flex items-center justify-end gap-1 text-[10px] text-gray-400 select-none pt-0.5">
                    <span>10:30 AM</span>
                    <svg className="w-3.5 h-3.5 text-[#53bdeb]" viewBox="0 0 16 15" fill="none">
                      <path d="M15.01 3.316l-7.23 7.23-3.09-3.09-.71.71 3.8 3.8 7.94-7.94-.71-.71zm-4.72 0l-.71-.71-4.52 4.52.71.71 4.52-4.52z" fill="currentColor"/>
                    </svg>
                  </div>
                </div>

                {/* Interactive Action Buttons */}
                {buttons.length > 0 && (
                  <div className="mt-1 w-full max-w-[320px] self-start flex flex-col divide-y divide-gray-200 overflow-hidden rounded-lg bg-white shadow-sm border border-gray-200/80">
                    {buttons.map((btn, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 text-[12.5px] font-medium text-[#00a884] hover:bg-gray-50 transition cursor-pointer"
                      >
                        {btn.type === 'URL' && (
                          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        )}
                        {btn.type === 'PHONE_NUMBER' && (
                          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        )}
                        {btn.type === 'QUICK_REPLY' && (
                          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                          </svg>
                        )}
                        <span className="truncate">{btn.text || (btn.type === 'URL' ? 'Visit Website' : btn.type === 'PHONE_NUMBER' ? 'Call Phone' : 'Quick Reply')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
