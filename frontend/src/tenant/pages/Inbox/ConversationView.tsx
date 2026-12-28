import { useState, useEffect, useRef, FormEvent } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Avatar } from '@/shared/components/ui/Avatar';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatDateTime, timeAgo } from '@/shared/utils/formatters';
import type { Message } from '@/shared/types';

interface ConversationData {
  conversation: {
    id: number;
    contact_id: number;
    status: string;
    chat_mode: string;
    contact?: { id: number; name: string; phone: string; email?: string; tags: string[]; avatar_url?: string };
    assigned_agent?: { id: number; name: string } | null;
  };
  messages: Message[];
}

export default function ConversationView() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<ConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);
  const [togglingAI, setTogglingAI] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!conversationId) return;
    setLoading(true);
    tenantWebApi
      .get<any>(`/conversations/${conversationId}`)
      .then((res) => {
        const raw = res.data;
        const conv = raw?.conversation || raw?.data?.conversation || raw?.data || raw;
        const msgs = raw?.messages || raw?.data?.messages || [];
        setData({
          conversation: conv,
          messages: msgs,
        });
      })
      .catch(() => {
        setData(null);
        setError('Could not load conversation.');
      })
      .finally(() => setLoading(false));
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data?.messages]);

  const handleToggleAI = async () => {
    if (!conversationId || togglingAI) return;
    setTogglingAI(true);
    try {
      const res = await tenantWebApi.post<any>(`/conversations/${conversationId}/toggle-ai`);
      setData((prev) =>
        prev
          ? {
              ...prev,
              conversation: {
                ...prev.conversation,
                chat_mode: res.data.chat_mode,
              },
            }
          : prev
      );
    } catch {
      setError('Failed to toggle AI mode.');
    } finally {
      setTogglingAI(false);
    }
  };

  const handleGenerateAIReply = async (autoSend = false) => {
    if (!conversationId || generatingAI) return;
    setGeneratingAI(true);
    try {
      const res = await tenantWebApi.post<any>(`/conversations/${conversationId}/ai-reply`, { send: autoSend });
      if (autoSend && res.data?.message) {
        setData((prev) =>
          prev ? { ...prev, messages: [...prev.messages, res.data.message] } : prev
        );
      } else if (res.data?.reply) {
        setInput(res.data.reply);
      }
    } catch {
      setError('Failed to generate AI reply.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    if (!content || !conversationId || sending) return;
    setSending(true);
    try {
      const sent = await tenantWebApi.post<Message>(`/conversations/${conversationId}/messages`, { content });
      setData((prev) =>
        prev ? { ...prev, messages: [...prev.messages, sent.data] } : prev
      );
      setInput('');
    } catch {
      setError('Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleAssign = async () => {
    if (!conversationId) return;
    setActionLoading(true);
    try {
      await tenantWebApi.patch(`/conversations/${conversationId}/assign`);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          conversation: {
            ...prev.conversation,
            assigned_agent: { id: 0, name: 'You' },
          },
        };
      });
    } catch {
      setError('Failed to assign.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolve = async () => {
    if (!conversationId) return;
    setActionLoading(true);
    try {
      await tenantWebApi.post(`/conversations/${conversationId}/resolve`);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          conversation: { ...prev.conversation, status: 'resolved' },
        };
      });
    } catch {
      setError('Failed to resolve.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="Conversation not found"
        description={error || 'This conversation may have been deleted.'}
        action={
          <Link to="/inbox">
            <Button variant="outline">Back to Inbox</Button>
          </Link>
        }
      />
    );
  }

  const { conversation, messages } = data;
  const contact = conversation.contact;

  return (
    <div className="flex h-[calc(100dvh-8rem)] sm:h-[calc(100vh-8rem)] flex-col overflow-hidden bg-slate-950">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 sm:px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/inbox" className="text-slate-400 hover:text-white shrink-0">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <Avatar
            name={contact?.name || contact?.phone || 'Unknown'}
            url={contact?.avatar_url}
            size="md"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {contact?.name || contact?.phone || 'Unknown'}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="truncate">{contact?.phone}</span>
              {contact?.tags?.map((t) => (
                <Badge key={t} color="gray">{t}</Badge>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* AI Bot Mode Toggle Button */}
          <button
            type="button"
            onClick={handleToggleAI}
            disabled={togglingAI}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all border ${
              conversation.chat_mode === 'bot' || conversation.chat_mode === 'auto_bot'
                ? 'bg-red-950/60 text-red-300 border-red-800/80 shadow-sm hover:bg-red-900/50'
                : 'bg-slate-850 text-slate-400 border-slate-700 hover:bg-slate-800'
            }`}
            title="Click to toggle between AI Auto-Responder and Manual Agent mode"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                conversation.chat_mode === 'bot' || conversation.chat_mode === 'auto_bot'
                  ? 'bg-red-500 animate-pulse'
                  : 'bg-slate-500'
              }`}
            />
            {conversation.chat_mode === 'bot' || conversation.chat_mode === 'auto_bot'
              ? '🤖 AI: Active'
              : '👤 AI: Off'}
          </button>

          <Badge color={conversation.status === 'open' ? 'green' : conversation.status === 'resolved' ? 'gray' : 'amber'}>
            {conversation.status}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            loading={actionLoading}
            onClick={handleAssign}
            disabled={!!conversation.assigned_agent}
            className="hidden sm:inline-flex"
          >
            {conversation.assigned_agent ? `Assigned: ${conversation.assigned_agent.name}` : 'Assign to me'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={actionLoading}
            onClick={handleResolve}
            disabled={conversation.status === 'resolved'}
          >
            Resolve
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-3 bg-slate-950">
        {messages.length === 0 && (
          <div className="py-16 text-center text-sm text-slate-500">No messages yet</div>
        )}
        {messages.map((msg) => {
          const isOutbound = msg.direction === 'outbound';
          return (
            <div
              key={msg.id}
              className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3 sm:px-4 py-2.5 ${
                  isOutbound
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/20 rounded-br-md'
                    : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-md shadow-sm'
                }`}
              >
                {msg.type === 'image' && msg.content?.url && (
                  <img src={msg.content.url} alt="" className="mb-2 max-h-48 rounded-lg" />
                )}
                {msg.type === 'audio' && msg.content?.url && (
                  <audio controls src={msg.content.url} className="mb-2 max-w-full" />
                )}
                {msg.type === 'document' && msg.content?.url && (
                  <a
                    href={msg.content.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mb-2 flex items-center gap-2 text-sm underline"
                  >
                    📎 {msg.content.filename || 'Document'}
                  </a>
                )}
                {/* Template header media rendering */}
                {msg.type === 'template' && msg.content?.header_type === 'image' && msg.content?.header_content && (
                  <img
                    src={msg.content.header_content}
                    alt="Template image"
                    className="mb-2 w-full max-h-52 object-cover rounded-xl border border-white/10"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
                {msg.type === 'template' && msg.content?.header_type === 'video' && msg.content?.header_content && (
                  <video
                    controls
                    src={msg.content.header_content}
                    className="mb-2 w-full max-h-52 rounded-xl"
                  />
                )}
                {msg.type === 'template' && msg.content?.header_type === 'document' && msg.content?.header_content && (
                  <a
                    href={msg.content.header_content}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mb-2 flex items-center gap-2 text-xs underline opacity-80"
                  >
                    📄 {msg.content.header_content.split('/').pop() || 'Document'}
                  </a>
                )}
                {/* Template badge if applicable */}
                {(msg.type === 'template' || msg.is_template || msg.template_name || msg.content?.template_name) && (
                  <div className={`mb-1 flex items-center gap-1 text-[11px] font-semibold ${isOutbound ? 'text-red-100' : 'text-slate-400'}`}>
                    <span>📝</span>
                    <span className="truncate">{msg.template_name || msg.content?.template_name || 'WhatsApp Template'}</span>
                  </div>
                )}
                <div className="text-sm leading-relaxed whitespace-pre-wrap">
                  {typeof msg.content === 'string'
                    ? msg.content
                    : msg.content?.text
                    ? msg.content.text
                    : msg.content?.message
                    ? msg.content.message
                    : msg.template_name
                    ? `Template: ${msg.template_name}`
                    : msg.content?.template_name
                    ? `Template: ${msg.content.template_name}`
                    : msg.type === 'text'
                    ? (msg.content?.text || '')
                    : 'WhatsApp Template'}
                </div>
                <div
                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                    isOutbound ? 'text-red-200' : 'text-slate-500'
                  }`}
                >
                  <span>{formatDateTime(msg.created_at)}</span>
                  {isOutbound && msg.status === 'read' && <span>✓✓</span>}
                  {isOutbound && msg.status === 'delivered' && <span>✓✓</span>}
                  {isOutbound && msg.status === 'sent' && <span>✓</span>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-950/80 border-t border-red-800 px-4 py-2 text-sm text-red-300">
          {error}
          <button onClick={() => setError('')} className="ml-2 underline">dismiss</button>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSend} className="border-t border-slate-800 bg-slate-900 px-3 sm:px-4 py-3 safe-bottom">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              conversation.chat_mode === 'bot' || conversation.chat_mode === 'auto_bot'
                ? 'Type or ⚡ AI Reply...'
                : 'Type a message...'
            }
            className="flex-1 min-w-0 rounded-full border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 px-3 sm:px-4 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500"
            disabled={conversation.status === 'resolved'}
          />
          <button
            type="button"
            onClick={() => handleGenerateAIReply(false)}
            disabled={generatingAI || conversation.status === 'resolved'}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full text-[11px] sm:text-xs font-bold bg-gradient-to-r from-red-600 to-rose-700 text-white shadow-sm hover:from-red-700 hover:to-rose-800 transition-all disabled:opacity-50 shrink-0 shadow-red-600/20"
            title="Use AI to suggest an instant response based on the conversation history"
          >
            {generatingAI ? (
              <>
                <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                <span className="hidden sm:inline">Thinking...</span>
              </>
            ) : (
              <>
                <span>⚡</span>
                <span className="hidden sm:inline">AI Reply</span>
              </>
            )}
          </button>
          <Button
            type="submit"
            size="md"
            loading={sending}
            disabled={!input.trim() || conversation.status === 'resolved'}
            className="shrink-0"
          >
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
