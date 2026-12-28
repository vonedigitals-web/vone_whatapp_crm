import React from 'react';

export interface Conversation {
  id: number;
  status: 'open' | 'pending' | 'resolved' | 'needs_human';
  chat_mode?: 'bot' | 'human' | 'auto_bot' | string;
  is_ai_active?: boolean;
  unread_count: number;
  last_message_preview?: string;
  last_message_at?: string;
  last_customer_message_at?: string;
  customer_service_window?: string | null;
  labels?: string[];
  contact?: {
    id: number;
    name: string;
    phone: string;
    avatar_url?: string;
  };
  assigned_agent?: {
    id: number;
    name: string;
  };
}

interface Props {
  conversations: Conversation[];
  selectedId: number | null;
  onSelect: (conv: Conversation) => void;
  statusFilter: string;
  onStatusFilterChange: (s: string) => void;
  search: string;
  onSearchChange: (s: string) => void;
}

export const ConversationList: React.FC<Props> = ({
  conversations,
  selectedId,
  onSelect,
  statusFilter,
  onStatusFilterChange,
  search,
  onSearchChange,
}) => {
  return (
    <div className={`w-full md:w-80 lg:w-96 border-r border-slate-800 bg-slate-900 text-slate-100 flex flex-col h-full shrink-0 ${selectedId ? 'hidden md:flex' : 'flex'}`}>
      {/* Search & Tabs */}
      <div className="p-3 border-b border-slate-800 space-y-2.5">
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search contacts & chats..."
          className="w-full text-sm px-3 py-2 bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
        />
        <div className="flex gap-1 text-xs overflow-x-auto pb-1 scrollbar-thin">
          {['all', 'open', 'needs_human', 'pending', 'resolved'].map((st) => (
            <button
              key={st}
              onClick={() => onStatusFilterChange(st)}
              className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-750 hover:text-white'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800">
        {conversations.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No conversations match your filter</div>
        ) : (
          conversations.map((c) => {
            const isSelected = c.id === selectedId;
            return (
              <div
                key={c.id}
                onClick={() => onSelect(c)}
                className={`p-3.5 cursor-pointer transition-all flex items-start gap-3 hover:bg-slate-800/60 ${
                  isSelected ? 'bg-red-950/40 border-l-4 border-red-600' : ''
                }`}
              >
                <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-red-600 to-rose-700 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm shadow-red-900/40">
                  {c.contact?.name ? c.contact.name[0].toUpperCase() : 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline gap-1">
                    <span className="font-semibold text-white text-sm truncate">
                      {c.contact?.name || c.contact?.phone || `Chat #${c.id}`}
                    </span>
                    {c.last_message_at && (
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(c.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {typeof c.last_message_preview === 'string'
                      ? c.last_message_preview
                      : c.last_message_preview
                      ? (c.last_message_preview as any).text || (c.last_message_preview as any).message || 'Template message'
                      : 'No messages yet'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${
                        c.status === 'open'
                          ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60'
                          : c.status === 'needs_human'
                          ? 'bg-red-950/80 text-red-400 border-red-800/60 animate-pulse'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {c.status.replace('_', ' ')}
                    </span>
                    {c.chat_mode === 'human' ? (
                      <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 flex items-center gap-0.5">
                        👤 Human
                      </span>
                    ) : (
                      <span className="text-[10px] bg-red-950/80 text-rose-300 px-1.5 py-0.5 rounded border border-red-800/60 flex items-center gap-0.5">
                        🤖 AI
                      </span>
                    )}
                    {c.labels?.map((t) => (
                      <span key={t} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                {c.unread_count > 0 && (
                  <span className="h-5 min-w-[20px] rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center px-1 shadow-sm shadow-red-600/30">
                    {c.unread_count}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
