import React, { useState } from 'react';

interface Props {
  isWindowActive: boolean;
  onSend: (payload: { message_type: string; content?: string; template_id?: number }) => Promise<void>;
  quickReplies: { shortcut: string; message: string }[];
  templates: { id: number; name: string; category: string }[];
}

export const MessageComposer: React.FC<Props> = ({
  isWindowActive,
  onSend,
  quickReplies,
  templates,
}) => {
  const [text, setText] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | ''>('');
  const [mode, setMode] = useState<'text' | 'template'>('text');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [sending, setSending] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setText(val);
    setShowQuickReplies(val.startsWith('/'));
  };

  const handleSelectQuickReply = (msg: string) => {
    setText(msg);
    setShowQuickReplies(false);
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || !text.trim()) return;
    setSending(true);
    try {
      await onSend({ message_type: 'text', content: text.trim() });
      setText('');
    } finally {
      setSending(false);
    }
  };

  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || !selectedTemplateId) return;
    setSending(true);
    try {
      await onSend({ message_type: 'template', template_id: Number(selectedTemplateId) });
      setSelectedTemplateId('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-3 bg-slate-900 border-t border-slate-800 relative">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-all ${
              mode === 'text'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            💬 Direct Message
          </button>
          <button
            type="button"
            onClick={() => setMode('template')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-all ${
              mode === 'template'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            📋 Template ({templates.length})
          </button>
        </div>

        {!isWindowActive && (
          <span className="text-[11px] text-amber-400 font-medium hidden sm:inline">
            ⚠️ 24h window closed — Direct messages or templates can be sent
          </span>
        )}
      </div>

      {/* Quick Reply Popover */}
      {showQuickReplies && mode === 'text' && (
        <div className="absolute bottom-16 left-4 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl w-80 max-h-48 overflow-y-auto divide-y divide-slate-800 z-50">
          <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase bg-slate-950">
            Quick Replies (type /)
          </div>
          {quickReplies
            .filter((qr) => qr.shortcut.toLowerCase().includes(text.slice(1).toLowerCase()))
            .map((qr) => (
              <button
                key={qr.shortcut}
                type="button"
                onClick={() => handleSelectQuickReply(qr.message)}
                className="w-full text-left p-2.5 hover:bg-slate-800 transition-colors"
              >
                <div className="text-xs font-semibold text-red-400">/{qr.shortcut}</div>
                <div className="text-xs text-slate-300 truncate">{qr.message}</div>
              </button>
            ))}
        </div>
      )}

      {/* Mode Form */}
      {mode === 'text' ? (
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={handleInputChange}
            placeholder="Type a direct message to this customer..."
            className="flex-1 bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="bg-red-600 hover:bg-red-700 text-white font-semibold px-5 py-2.5 rounded-full text-sm transition-all disabled:opacity-50 shadow-sm shadow-red-600/30 cursor-pointer shrink-0"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSendTemplate} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value ? Number(e.target.value) : '')}
            className="flex-1 min-w-0 border border-slate-700 bg-slate-950 text-slate-100 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="" className="bg-slate-900 text-slate-300">Choose an approved WhatsApp Template...</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id} className="bg-slate-900 text-slate-100">
                {t.name} ({t.category})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!selectedTemplateId || sending}
            className="bg-red-600 hover:bg-red-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all disabled:opacity-50 shadow-sm shrink-0 cursor-pointer"
          >
            {sending ? 'Sending...' : 'Send Template'}
          </button>
        </form>
      )}
    </div>
  );
};
