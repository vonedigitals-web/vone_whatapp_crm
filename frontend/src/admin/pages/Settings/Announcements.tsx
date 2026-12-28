import { useState, useEffect, FormEvent } from 'react';
import { adminApi } from '@/shared/utils/api';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Textarea } from '@/shared/components/ui/Textarea';
import { Select } from '@/shared/components/ui/Select';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatDateTime } from '@/shared/utils/formatters';

interface Announcement {
  id: number;
  title: string;
  content: string;
  type: string;
  is_active: boolean;
  created_at: string;
}

export default function Announcements() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', type: 'info' });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchAnnouncements = () => {
    setLoading(true);
    adminApi
      .get<{ data: Announcement[]; meta: unknown }>('/announcements')
      .then((res) => setAnnouncements(res.data.data))
      .catch(() => setAnnouncements([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      setError('Title and message are required.');
      return;
    }
    setError('');
    setCreating(true);
    try {
      await adminApi.post('/announcements', form);
      setModalOpen(false);
      setForm({ title: '', content: '', type: 'info' });
      fetchAnnouncements();
    } catch {
      setError('Failed to create announcement.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/announcements/${deleteTarget.id}`);
      setAnnouncements((prev) => prev.filter((a) => a.id !== deleteTarget.id));
    } catch {
      setError('Failed to delete announcement.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    try {
      await adminApi.delete('/announcements');
      setAnnouncements([]);
    } catch {
      setError('Failed to clear announcements.');
    } finally {
      setDeleting(false);
      setConfirmDeleteAll(false);
    }
  };

  const typeColor = (type: string) => {
    switch (type) {
      case 'warning': return 'pending';
      case 'maintenance': return 'trial';
      case 'feature': return 'active';
      default: return 'info';
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Announcements</h1>
          <p className="mt-1 text-sm text-slate-400">Broadcast messages to tenants or the whole platform.</p>
        </div>
        <div className="flex items-center gap-2">
          {announcements.length > 0 && (
            <Button
              variant="danger"
              onClick={() => setConfirmDeleteAll(true)}
              className="w-full sm:w-auto"
            >
              🗑️ Clear All
            </Button>
          )}
          <Button onClick={() => setModalOpen(true)} className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold">
            New Announcement
          </Button>
        </div>
      </div>

      {error && <div className="rounded-md bg-red-950/60 border border-red-800/80 px-3 py-2 text-sm text-red-300">{error}</div>}

      {!announcements.length ? (
        <Card>
          <EmptyState title="No announcements" description="Create your first announcement to notify tenants." />
        </Card>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-100">{a.title}</h3>
                    <Badge color={typeColor(a.type)}>{a.type}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">{a.content}</p>
                  <p className="mt-2 text-xs text-slate-400">{formatDateTime(a.created_at)}</p>
                </div>
                <Button size="sm" variant="danger" onClick={() => setDeleteTarget(a)}>
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setError('');
        }}
        title="New Announcement"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button onClick={handleCreate} loading={creating} className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold">
              Publish
            </Button>
          </div>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. Scheduled maintenance"
            required
          />
          <Textarea
            label="Message"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Describe the update or notice..."
            required
            rows={4}
          />
          <Select
            label="Type"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            options={[
              { value: 'info', label: 'Info' },
              { value: 'warning', label: 'Warning' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'feature', label: 'Feature' },
            ]}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete announcement"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmText="Delete"
        danger
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onCancel={() => setConfirmDeleteAll(false)}
        onConfirm={handleDeleteAll}
        title="Clear All Announcements"
        message="Are you sure you want to delete all announcements across the platform? This cannot be undone."
        confirmText="Yes, Clear All"
        danger
      />
    </div>
  );
}
