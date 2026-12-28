import React, { useEffect, useState, useRef } from 'react';
import { Conversation } from './ConversationList';
import { MessageComposer } from './MessageComposer';

export interface MessageItem {
  id: number;
  direction: 'inbound' | 'outbound';
  type?: string;
  message_type?: string;
  sender_type?: string;
  content?: any;
  media_url?: string;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  failure_reason?: string;
  template_name?: string;
  created_at: string;
}

interface Props {
  conversation: Conversation;
  messages: MessageItem[];
  onSendMessage: (payload: { message_type: string; content?: string; template_id?: number }) => Promise<void>;
  quickReplies: { shortcut: string; message: string }[];
  templates: { id: number; name: string; category: string }[];
  onBack?: () => void;
  onToggleAi?: (conversationId: number, enabled: boolean) => Promise<void>;
}

export const ChatWindow: React.FC<Props> = ({
  conversation,
  messages,
  onSendMessage,
  quickReplies,
  templates,
  onBack,
  onToggleAi,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [togglingAi, setTogglingAi] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isAiActive = conversation.chat_mode !== 'human';

  const handleToggleAi = async () => {
    if (togglingAi) return;
    setTogglingAi(true);
    try {
      if (onToggleAi) {
        await onToggleAi(conversation.id, !isAiActive);
      }
    } finally {
      setTogglingAi(false);
    }
  };

  // Live-update 24h countdown every 1 second
  useEffect(() => {
    const updateCountdown = () => {
      let remaining = 0;
      if (conversation.customer_service_window) {
        remaining = new Date(conversation.customer_service_window).getTime() - Date.now();
      } else if (conversation.last_customer_message_at) {
        const elapsed = Date.now() - new Date(conversation.last_customer_message_at).getTime();
        remaining = 24 * 60 * 60 * 1000 - elapsed;
      } else if (conversation.last_message_at) {
        const elapsed = Date.now() - new Date(conversation.last_message_at).getTime();
        remaining = 24 * 60 * 60 * 1000 - elapsed;
      }

      // Extra safeguard: check latest inbound message from loaded messages
      const lastInbound = [...messages].reverse().find(m => m.direction === 'inbound');
      if (lastInbound && lastInbound.created_at) {
        const inboundTime = new Date(lastInbound.created_at).getTime();
        const inboundRemaining = (24 * 60 * 60 * 1000) - (Date.now() - inboundTime);
        if (inboundRemaining > remaining) {
          remaining = inboundRemaining;
        }
      }

      setRemainingMs(remaining > 0 ? remaining : 0);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [conversation.customer_service_window, conversation.last_customer_message_at, conversation.last_message_at, messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const isWindowActive = remainingMs > 0;
  const hoursLeft = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutesLeft = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950 text-slate-100 relative min-w-0">
      {/* Header */}
      <div className="h-14 border-b border-slate-800 bg-slate-900 flex items-center justify-between px-3 sm:px-4 z-10 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
              title="Back to conversations"
              aria-label="Back"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-red-600 text-white font-bold flex items-center justify-center text-xs sm:text-sm shrink-0 shadow-sm shadow-red-600/30">
            {conversation.contact?.name ? conversation.contact.name[0].toUpperCase() : 'U'}
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold text-xs sm:text-sm text-white leading-tight truncate">
              {conversation.contact?.name || conversation.contact?.phone}
            </h2>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">{conversation.contact?.phone}</p>
          </div>
        </div>

        {/* Actions & Status Header */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-2">
          {/* AI Auto-Reply Toggle Button */}
          <button
            onClick={handleToggleAi}
            disabled={togglingAi}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all border shadow-sm ${
              isAiActive
                ? 'bg-gradient-to-r from-red-600 to-rose-600 border-red-500 text-white shadow-red-950/40 hover:brightness-110 active:scale-95'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-750 active:scale-95'
            } ${togglingAi ? 'opacity-60 cursor-wait' : ''}`}
            title={isAiActive ? 'AI Auto-Reply is active for this chat. Click to turn OFF.' : 'AI Auto-Reply is OFF for this chat. Click to turn ON.'}
          >
            <span className="text-xs sm:text-sm">🤖</span>
            <span className="hidden xs:inline">AI Auto-Reply:</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${
                isAiActive ? 'bg-black/30 text-white' : 'bg-slate-900 text-slate-400'
              }`}
            >
              {isAiActive ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* 24-Hour Service Window Banner */}
          {isWindowActive ? (
            <div className="flex items-center gap-1 px-2 sm:px-3 py-1 bg-emerald-950/80 border border-emerald-800/60 rounded-full text-emerald-400 text-[10px] sm:text-xs font-medium">
              <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>🟢 {hoursLeft}h {minutesLeft}m <span className="hidden sm:inline">remaining</span></span>
            </div>
          ) : (
            <div className="flex items-center gap-1 px-2 sm:px-3 py-1 bg-amber-950/80 border border-amber-800/60 rounded-full text-amber-400 text-[10px] sm:text-xs font-semibold">
              <span>🔴 <span className="hidden sm:inline">24h Expired (</span>Templates Only<span className="hidden sm:inline">)</span></span>
            </div>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => {
          const isOut = m.direction === 'outbound';
          const msgType = m.message_type || m.type || 'text';
          const textContent = typeof m.content === 'string' 
            ? m.content 
            : (m.content?.text || m.content?.message || (m.template_name ? `Template: ${m.template_name}` : (m.content?.template_name ? `Template: ${m.content.template_name}` : '')));

          return (
            <div key={m.id} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[75%] sm:max-w-[60%] rounded-2xl px-3.5 py-2 shadow-sm ${
                  isOut 
                    ? (m.status === 'failed' ? 'bg-red-700 text-white rounded-br-none border border-red-800' : 'bg-red-600 text-white rounded-br-none shadow-md shadow-red-950/40')
                    : 'bg-slate-850 text-slate-100 rounded-bl-none border border-slate-700'
                }`}
              >
                {/* Media Renderers */}
                {msgType === 'image' && m.media_url && (
                  <img src={m.media_url} alt="" className="rounded-lg mb-1.5 max-h-60 object-cover" />
                )}
                {msgType === 'video' && m.media_url && (
                  <video controls src={m.media_url} className="rounded-lg mb-1.5 max-h-60" />
                )}
                {msgType === 'voice' && m.media_url && (
                  <audio controls src={m.media_url} className="mb-1.5 max-w-full" />
                )}
                {msgType === 'document' && m.media_url && (
                  <a href={m.media_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline text-xs mb-1">
                    📄 Document Attachment
                  </a>
                )}

                {/* Template header media — image/video/document from template */}
                {msgType === 'template' && (
                  typeof m.content === 'object' && m.content !== null
                ) && (() => {
                  const c = m.content as any;
                  const hType = c?.header_type;
                  const hUrl = c?.header_content;
                  if (!hUrl || !hType || hType === 'none' || hType === 'text') return null;
                  if (hType === 'image') return (
                    <img
                      src={hUrl}
                      alt="Template image"
                      className="rounded-xl mb-2 w-full max-h-52 object-cover border border-white/10"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  );
                  if (hType === 'video') return (
                    <video controls src={hUrl} className="rounded-xl mb-2 w-full max-h-52" />
                  );
                  if (hType === 'document') return (
                    <a href={hUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline text-xs mb-1 opacity-80">
                      📄 {hUrl.split('/').pop() || 'Document'}
                    </a>
                  );
                  return null;
                })()}

                <p className="text-sm leading-relaxed whitespace-pre-wrap">{textContent || (msgType === 'template' ? 'WhatsApp Template' : '')}</p>

                {m.failure_reason && (
                  <p className="text-[11px] text-red-200 bg-red-950/80 border border-red-800 px-2 py-0.5 rounded mt-1">
                    Failed: {m.failure_reason}
                  </p>
                )}

                <div className={`flex items-center justify-between gap-1 mt-1 text-[10px] ${isOut ? 'text-red-200' : 'text-slate-400'}`}>
                  <div className="flex items-center gap-1">
                    {m.sender_type === 'ai' && (
                      <span className="bg-red-950/90 text-red-300 font-bold text-[9px] px-1.5 py-0.2 rounded-full border border-red-800/60 flex items-center gap-0.5 shadow-sm">
                        🤖 AI
                      </span>
                    )}
                    {m.sender_type === 'bot' && (
                      <span className="bg-purple-950/90 text-purple-300 font-bold text-[9px] px-1.5 py-0.2 rounded-full border border-purple-800/60">
                        ⚡ Flow
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isOut && (
                      <span title={m.failure_reason || m.status}>
                        {m.status === 'pending' && '🕒'}
                        {m.status === 'sent' && '✓'}
                        {m.status === 'delivered' && '✓✓'}
                        {m.status === 'read' && <span className="text-white font-bold">✓✓</span>}
                        {m.status === 'failed' && <span className="text-white font-bold text-xs">⚠️ Failed</span>}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Composer Component */}
      <MessageComposer
        isWindowActive={isWindowActive}
        onSend={onSendMessage}
        quickReplies={quickReplies}
        templates={templates}
      />
    </div>
  );
};
