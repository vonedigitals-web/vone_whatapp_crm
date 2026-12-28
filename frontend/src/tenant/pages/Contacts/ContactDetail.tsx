import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { Avatar } from '@/shared/components/ui/Avatar';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { DataTable } from '@/shared/components/ui/DataTable';
import { formatDateTime, timeAgo } from '@/shared/utils/formatters';
import { isValidPhone } from '@/shared/utils/validators';
import type { Contact, PaginatedResponse } from '@/shared/types';
import type { DataTableColumn } from '@/shared/components/ui/DataTable';

interface ConversationRow {
  id: number;
  status: string;
  last_message_preview?: string;
  last_message_at?: string;
}

export default function ContactDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [contact, setContact] = useState<Contact | null>(null);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showEdit, setShowEdit] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    tenantWebApi
      .get<{ data: Contact } | Contact>(`/contacts/${id}`)
      .then((res) => {
        const raw = res.data;
        const c: Contact = (raw as any)?.data ? (raw as any).data : raw;
        setContact(c);
        setFormName(c.name || '');
        setFormPhone(c.phone || '');
        setFormEmail(c.email || '');
        setFormTags(
          (Array.isArray(c.tags)
            ? c.tags.map((t: any) => (typeof t === 'string' ? t : t?.name || '')).filter(Boolean)
            : []
          ).join(', ')
        );
        setFormNotes(c.notes || '');
      })
      .catch(() => {
        setError('Could not load contact details.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!contact?.phone) return;
    tenantWebApi
      .get<{ data: any[] } | any[]>('/conversations', { params: { search: contact.phone, page: 1 } })
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray((raw as any)?.data) ? (raw as any).data : (Array.isArray(raw) ? raw : []);
        setConversations(list);
      })
      .catch(() => setConversations([]));
  }, [contact?.phone]);

  const handleSave = async () => {
    if (!contact) return;
    if (!formPhone.trim() || !isValidPhone(formPhone)) {
      setFormError('Valid phone number is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await tenantWebApi.put(`/contacts/${contact.id}`, {
        name: formName.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim() || undefined,
        tags: formTags.split(',').map((t) => t.trim()).filter(Boolean),
        notes: formNotes.trim() || undefined,
      });
      setShowEdit(false);
      const latest = await tenantWebApi.get<Contact>(`/contacts/${contact.id}`).catch(() => null);
      if (latest) setContact(latest.data);
    } catch {
      setFormError('Failed to save changes.');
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

  if (error || !contact) {
    return (
      <EmptyState
        title="Contact not found"
        description={error}
        action={
          <Link to="/contacts">
            <Button variant="outline">Back to Contacts</Button>
          </Link>
        }
      />
    );
  }

  const convColumns: DataTableColumn<ConversationRow>[] = [
    {
      key: 'status',
      label: 'Status',
      render: (c) => (
        <Badge color={c.status === 'open' ? 'green' : c.status === 'resolved' ? 'gray' : 'amber'}>
          {c.status}
        </Badge>
      ),
    },
    {
      key: 'last_message_preview',
      label: 'Last Message',
      render: (c) => <span className="truncate text-sm">{typeof c.last_message_preview === 'string' ? c.last_message_preview : (c.last_message_preview ? (c.last_message_preview as any).text || (c.last_message_preview as any).message || 'Template message' : '—')}</span>,
    },
    {
      key: 'last_message_at',
      label: 'Time',
      render: (c) => <span className="text-xs text-gray-500">{timeAgo(c.last_message_at)}</span>,
    },
    {
      key: 'actions',
      label: '',
      render: (c) => (
        <Link to={`/inbox/${c.id}`}>
          <Button variant="outline" size="sm">Open</Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/contacts" className="text-slate-400 hover:text-slate-200">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-100">Contact Details</h1>
      </div>

      <Card
        title="Contact Information"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowEdit(true)}>Edit</Button>
            <Button size="sm" onClick={() => navigate('/inbox')}>
              Send Message
            </Button>
          </div>
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5">
          <Avatar name={contact.name || contact.phone} url={contact.avatar_url} size="xl" className="shrink-0" />
          <div className="min-w-0 space-y-2">
            <div className="text-lg font-semibold text-slate-100">{contact.name || '—'}</div>
            <div className="text-sm text-slate-400">{contact.phone}</div>
            {contact.email && <div className="text-sm text-slate-400">{contact.email}</div>}
            <div className="flex flex-wrap gap-1">
              {(Array.isArray(contact.tags) ? contact.tags : []).map((t: any) => {
                const tagText = typeof t === 'string' ? t : t?.name;
                const tagKey = typeof t === 'string' ? t : (t?.id ?? tagText);
                return (
                  <Badge key={tagKey} color="red">{tagText}</Badge>
                );
              })}
            </div>
            {contact.notes && (
              <div className="mt-2 rounded-lg bg-slate-950 border border-slate-800 p-3 text-sm text-slate-300">
                {contact.notes}
              </div>
            )}
            <div className="text-xs text-slate-500">
              Source: {contact.source || '—'} · Created {formatDateTime(contact.created_at)}
            </div>
          </div>
        </div>
      </Card>

      <Card title="Conversations">
        <DataTable
          columns={convColumns}
          data={conversations}
          rowKey={(c) => c.id}
          emptyTitle="No conversations"
          emptyDescription="No conversations with this contact yet."
        />
      </Card>

      <Modal
        open={showEdit}
        onClose={() => setShowEdit(false)}
        title="Edit Contact"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>Save Changes</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Name" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Name" />
          <Input label="Phone" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} required />
          <Input label="Email" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
          <Input label="Tags" value={formTags} onChange={(e) => setFormTags(e.target.value)} placeholder="tag1, tag2" hint="Comma-separated" />
          <div className="w-full">
            <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
            <textarea
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Internal notes about this contact..."
            />
          </div>
          {formError && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
        </div>
      </Modal>
    </div>
  );
}
