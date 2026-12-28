import React, { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import { ConversationList, Conversation } from './ConversationList';
import { ChatWindow, MessageItem } from './ChatWindow';
import { Button } from '@/shared/components/ui/Button';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';

export default function InboxPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [quickReplies, setQuickReplies] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Load initial list & quick replies
  useEffect(() => {
    tenantWebApi.get('/conversations', { params: { status: statusFilter, search } })
      .then((res) => {
        const list = res.data?.data || res.data || [];
        setConversations(list);
        if (list.length > 0 && !selectedConv && typeof window !== 'undefined' && window.innerWidth >= 768) {
          setSelectedConv(list[0]);
        }
      })
      .catch(() => setConversations([]));

    tenantWebApi.get('/quick-replies')
      .then((res) => setQuickReplies(res.data?.data || []))
      .catch(() => setQuickReplies([]));

    tenantWebApi.get('/templates')
      .then((res) => setTemplates(res.data?.data || []))
      .catch(() => setTemplates([]));
  }, [statusFilter, search]);

  // Load messages when conversation changes
  useEffect(() => {
    if (!selectedConv) return;
    tenantWebApi.get(`/conversations/${selectedConv.id}/messages`)
      .then((res) => {
        setMessages(res.data?.messages || []);
      })
      .catch(() => setMessages([]));

    // Mark as read to clear unread badge
    tenantWebApi.patch(`/conversations/${selectedConv.id}/read`).catch(() => {});
  }, [selectedConv?.id]);

  // 3-Second Poll Loop
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await tenantWebApi.get('/conversations/poll');
        if (res.data?.conversations?.length > 0) {
          setConversations((prev) => {
            const map = new Map(prev.map((c) => [c.id, c]));
            res.data.conversations.forEach((c: Conversation) => map.set(c.id, c));
            return Array.from(map.values()).sort((a, b) => 
              new Date(b.last_message_at || 0).getTime() - new Date(a.last_message_at || 0).getTime()
            );
          });
        }
        if (selectedConv && res.data?.messages?.length > 0) {
          const newForThis = res.data.messages.filter((m: any) => m.conversation_id === selectedConv.id);
          if (newForThis.length > 0) {
            setMessages((prev) => {
              const map = new Map(prev.map((m) => [m.id, m]));
              newForThis.forEach((m: MessageItem) => map.set(m.id, m));
              return Array.from(map.values());
            });
          }
        }
      } catch (err) {}
    }, 3000);

    return () => clearInterval(interval);
  }, [selectedConv?.id]);

  const handleSendMessage = async (payload: any) => {
    if (!selectedConv) return;
    try {
      const res = await tenantWebApi.post(`/conversations/${selectedConv.id}/messages`, payload);
      if (res.data?.message) {
        setMessages((prev) => [...prev, res.data.message]);
      }
    } catch (err: any) {
      // Catch non-2xx responses so failed messages still render in state with ⚠️
      const failedMsg = err.response?.data?.message_record || err.response?.data?.message;
      if (failedMsg && typeof failedMsg === 'object') {
        setMessages((prev) => [...prev, failedMsg]);
      }
    }
  };

  const handleToggleAi = async (conversationId: number, enabled: boolean) => {
    const newMode = enabled ? 'bot' : 'human';
    // Optimistic update
    setSelectedConv((prev) => (prev && prev.id === conversationId ? { ...prev, chat_mode: newMode } : prev));
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, chat_mode: newMode } : c))
    );

    try {
      const res = await tenantWebApi.post(`/conversations/${conversationId}/toggle-ai`, { enabled });
      if (res.data?.conversation) {
        const updated = res.data.conversation;
        setSelectedConv((prev) => (prev && prev.id === conversationId ? { ...prev, ...updated } : prev));
        setConversations((prev) =>
          prev.map((c) => (c.id === conversationId ? { ...c, ...updated } : c))
        );
      }
    } catch (err) {
      console.error('Failed to toggle AI mode', err);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await tenantWebApi.delete('/conversations/clear-all');
      setConversations([]);
      setSelectedConv(null);
      setMessages([]);
    } catch {
      // ignore
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-slate-900 rounded-xl border border-slate-800 shadow-md text-slate-100">
      <div className="flex items-center justify-end gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900">
        <Button variant="danger" size="sm" onClick={() => setConfirmClear(true)} disabled={clearing}>
          {clearing ? 'Clearing...' : 'Clear all chat history'}
        </Button>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <ConversationList
          conversations={conversations}
          selectedId={selectedConv?.id || null}
          onSelect={(c) => setSelectedConv(c)}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          search={search}
          onSearchChange={setSearch}
        />
        {selectedConv ? (
          <div className={`flex-1 flex flex-col h-full min-w-0 ${selectedConv ? 'flex' : 'hidden md:flex'}`}>
            <ChatWindow
              conversation={selectedConv}
              messages={messages}
              onSendMessage={handleSendMessage}
              quickReplies={quickReplies}
              templates={templates}
              onBack={() => setSelectedConv(null)}
              onToggleAi={handleToggleAi}
            />
          </div>
        ) : (
          <div className="hidden md:flex flex-1 items-center justify-center text-slate-500">
            Select a conversation to start chatting
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmClear}
        title="Clear all chat history"
        message="This will permanently delete all conversations and messages. This action cannot be undone."
        confirmText={clearing ? 'Clearing...' : 'Clear all'}
        danger={true}
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
