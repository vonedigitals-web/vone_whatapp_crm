import { useState, useEffect, useCallback } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Button } from '@/shared/components/ui/Button';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Avatar } from '@/shared/components/ui/Avatar';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable } from '@/shared/components/ui/DataTable';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { timeAgo } from '@/shared/utils/formatters';
import { isValidPhone, sanitizePhone } from '@/shared/utils/validators';
import { ContactDetailPanel } from './ContactDetailPanel';
import { ImportContactsModal } from './ImportContactsModal';
import { SegmentBuilder } from './SegmentBuilder';
import type { Contact } from '@/shared/types';
import type { DataTableColumn } from '@/shared/components/ui/DataTable';

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [selectedContactId, setSelectedContactId] = useState<number | null>(null);

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSegmentBuilder, setShowSegmentBuilder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);

  // Quick form
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchContacts = useCallback(() => {
    setLoading(true);
    const params: Record<string, any> = { page, per_page: 25 };
    if (search.trim()) params.search = search.trim();
    if (tagFilter.trim()) params.tag_id = tagFilter.trim();

    tenantWebApi
      .get('/contacts', { params })
      .then((res) => {
        const raw = res.data;
        const list = raw?.data || raw || [];
        setContacts(list);
        setLastPage(raw?.meta?.last_page || 1);
        setTotalCount(raw?.meta?.total || list.length);
      })
      .catch(() => {
        setContacts([]);
      })
      .finally(() => setLoading(false));
  }, [page, search, tagFilter]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleSaveContact = async () => {
    const sanitized = sanitizePhone(formPhone.trim());
    if (!sanitized || !isValidPhone(sanitized)) {
      setFormError('Valid WhatsApp phone number required (e.g. +919876543210 or 10-digit mobile)');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await tenantWebApi.post('/contacts', {
        name: formName.trim() || 'WhatsApp Contact',
        phone: sanitized,
        email: formEmail.trim() || undefined,
      });
      setShowCreate(false);
      setFormName('');
      setFormPhone('');
      setFormEmail('');
      fetchContacts();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to create contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await tenantWebApi.delete(`/contacts/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchContacts();
    } catch {}
  };

  const columns: DataTableColumn<Contact>[] = [
    {
      key: 'name',
      label: 'Contact',
      render: (c) => (
        <div className="flex items-center gap-3">
          <Avatar name={c.name || c.phone || 'Contact'} url={c.avatar_url} size="sm" />
          <div>
            <div className="font-semibold text-slate-100 flex items-center gap-1.5">
              <span>{c.name || 'Unnamed Contact'}</span>
              {c.is_opted_out && (
                <span className="text-[10px] bg-rose-950/60 text-rose-300 border border-rose-800/80 font-bold px-1.5 py-0.2 rounded">Opted Out</span>
              )}
            </div>
            <div className="text-xs text-slate-400 font-mono">{c.phone}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'tags',
      label: 'Tags',
      render: (c: any) => (
        <div className="flex flex-wrap gap-1">
          {(Array.isArray(c.tags) ? c.tags : []).length > 0 ? (
            c.tags.map((t: any) => (
              <Badge key={typeof t === 'string' ? t : t.id} color="red">
                {typeof t === 'string' ? t : t.name}
              </Badge>
            ))
          ) : (
            <span className="text-xs text-slate-500">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      render: (c) => <span className="capitalize text-xs font-medium text-slate-300">{c.source || 'manual'}</span>,
    },
    {
      key: 'last_contacted_at',
      label: 'Last Contacted',
      render: (c) => <span className="text-xs text-slate-400">{c.last_contacted_at ? timeAgo(c.last_contacted_at) : 'Never'}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setSelectedContactId(c.id)}>
            Profile & Timeline
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteTarget(c)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Contacts</h1>
            <span className="inline-flex items-center rounded-full bg-red-950/60 px-2.5 py-0.5 text-xs font-medium text-red-400 border border-red-800/80">
              {totalCount} Contacts
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your customer database, custom fields, tags, and audience segmentation
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => setShowSegmentBuilder(true)}>
            + Segment
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowImport(true)} className="border-indigo-700/60 text-indigo-300 hover:bg-indigo-950/40">
            📥 Import Excel / CSV
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)} className="shadow-sm shadow-red-600/20">
            + New Contact
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center bg-slate-900/90 p-3 rounded-xl border border-slate-800 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name, WhatsApp phone, or email..."
          className="w-full sm:w-96"
          onClear={() => setSearch('')}
        />
      </div>

      {/* Contacts Table */}
      <DataTable
        columns={columns}
        data={contacts}
        rowKey={(c) => c.id}
        loading={loading}
        emptyTitle="No contacts found"
        emptyDescription="Create a contact or import a CSV file to get started."
      />

      {lastPage > 1 && (
        <Pagination page={page} lastPage={lastPage} onPageChange={setPage} />
      )}

      {/* Slide-over Detail & Timeline Panel */}
      {selectedContactId && (
        <ContactDetailPanel
          contactId={selectedContactId}
          onClose={() => setSelectedContactId(null)}
          onUpdated={fetchContacts}
        />
      )}

      {/* Import Modal */}
      <ImportContactsModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onSuccess={fetchContacts}
      />

      {/* Segment Builder Modal */}
      <SegmentBuilder
        open={showSegmentBuilder}
        onClose={() => setShowSegmentBuilder(false)}
        onSuccess={fetchContacts}
      />

      {/* Create Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create New Contact"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleSaveContact} loading={saving}>Save Contact</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/50 text-xs">
            <span className="text-slate-300">Have multiple contacts in an Excel/CSV file?</span>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setShowImport(true);
              }}
              className="text-indigo-400 hover:text-indigo-300 font-semibold underline flex items-center gap-1"
            >
              📥 Upload CSV & Extract Contacts
            </button>
          </div>

          <Input
            label="Full Name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="e.g. Rahul Sharma"
          />
          <div>
            <Input
              label="WhatsApp Phone Number"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              onBlur={() => {
                if (formPhone.trim()) {
                  setFormPhone(sanitizePhone(formPhone.trim()));
                }
              }}
              placeholder="e.g. 9876543210 or +919876543210"
              required
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Enter 10-digit number (auto-adds +91) or full international number with country code.
            </p>
          </div>
          <Input
            label="Email Address (Optional)"
            type="email"
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
            placeholder="e.g. rahul@example.com"
          />
          {formError && <p className="text-xs text-red-600">{formError}</p>}
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Contact"
        message={`Are you sure you want to delete ${deleteTarget?.name || deleteTarget?.phone}?`}
        confirmText="Delete"
        danger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
