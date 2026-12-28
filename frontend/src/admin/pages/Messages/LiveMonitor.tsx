import { useState, useEffect, useRef, useCallback } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { timeAgo } from '@/shared/utils/formatters';

interface LiveMessage {
  id: number;
  direction: 'inbound' | 'outbound';
  content: any;
  type: string;
  status: string;
  created_at: string;
  tenant_name?: string;
  contact_name?: string;
}

function formatMessageContent(content: any, type?: string): string {
  if (content == null) return type ? `[${type}]` : '—';
  if (typeof content === 'string') return content || (type ? `[${type}]` : '—');
  if (typeof content === 'object') {
    if (typeof content.text === 'string' && content.text.trim()) return content.text;
    if (typeof content.message === 'string' && content.message.trim()) return content.message;
    if (content.template_name) return `[Template: ${content.template_name}]`;
    return JSON.stringify(content);
  }
  return String(content);
}

export default function LiveMonitor() {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [connected, setConnected] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const mergeMessages = useCallback((incoming: LiveMessage[]) => {
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      return [...prev, ...fresh].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    });
  }, []);

  const poll = useCallback(async () => {
    try {
      const sinceId = messages.length ? messages[messages.length - 1].id : 0;
      const res = await adminApi.get<{ data: LiveMessage[] }>('/messages/live', {
        params: { since_id: sinceId },
      });
      const items = res.data?.data;
      if (Array.isArray(items)) {
        mergeMessages(items);
        setConnected(true);
      }
    } catch {
      setConnected(false);
    }
  }, [messages, mergeMessages]);

  useEffect(() => {
    adminApi
      .get<{ data: LiveMessage[] }>('/messages/live')
      .then((res) => {
        const items = res.data?.data;
        if (Array.isArray(items)) {
          setMessages(items);
          setConnected(true);
        }
      })
      .catch(() => setConnected(false));
  }, []);

  useEffect(() => {
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [poll]);

  useEffect(() => {
    if (autoScroll && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, autoScroll]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-white whitespace-nowrap">Live Message Monitor</h1>
          <Badge color={connected ? 'active' : 'failed'}>{connected ? 'Connected' : 'Offline'}</Badge>
        </div>
        <button
          type="button"
          onClick={() => setAutoScroll(!autoScroll)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
            autoScroll
              ? 'bg-red-600 text-white shadow-md shadow-red-600/30 hover:bg-red-700'
              : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
          }`}
        >
          Auto-scroll: {autoScroll ? 'On' : 'Off'}
        </button>
      </div>

      <Card padding={false}>
        <div ref={listRef} className="max-h-[70vh] overflow-y-auto">
          {!messages.length ? (
            <EmptyState title="No live messages" description="Messages will appear here as they arrive." />
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {messages.map((msg) => (
                <li key={msg.id} className="px-5 py-3 hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm min-w-0">
                      <span
                        className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                          msg.direction === 'inbound' ? 'bg-red-500 shadow-sm shadow-red-500/50' : 'bg-emerald-500'
                        }`}
                        title={msg.direction}
                      />
                      <span className="font-medium text-white truncate">{msg.contact_name || '—'}</span>
                      <span className="text-slate-500">→</span>
                      <span className="text-slate-400 truncate">{msg.tenant_name || 'Tenant'}</span>
                      <Badge color={msg.direction === 'inbound' ? 'pending' : 'active'}>{msg.direction}</Badge>
                    </div>
                    <span className="text-xs text-slate-500">{timeAgo(msg.created_at)}</span>
                  </div>
                  <p
                    className={`mt-1 ml-4 text-sm ${
                      msg.direction === 'inbound' ? 'text-slate-300' : 'text-slate-200'
                    }`}
                  >
                    {formatMessageContent(msg.content, msg.type)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
