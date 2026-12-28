import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '@/shared/utils/api';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { formatDate } from '@/shared/utils/formatters';

interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  permissions?: string[];
  activity_logs_count?: number;
  created_at: string;
}

interface Paginated {
  data: AdminUser[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

const ROLE_OPTIONS = [
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Admin' },
  { value: 'support', label: 'Support' },
  { value: 'auditor', label: 'Auditor' },
  { value: 'readonly', label: 'Read Only' },
];

const roleBadge = (role: string) => {
  switch (role) {
    case 'owner':
      return 'red' as const;
    case 'admin':
      return 'trial' as const;
    case 'support':
      return 'pending' as const;
    case 'auditor':
      return 'open' as const;
    default:
      return 'gray' as const;
  }
};

export default function AdminUsers() {
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createRole, setCreateRole] = useState('support');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAdmins = useCallback(() => {
    setLoading(true);
    adminApi
      .get<Paginated>('/security/admins', { params: { page } })
      .then((res) => {
        setRows(res.data.data);
        setMeta(res.data.meta);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleCreate = async () => {
    if (!createName.trim() || !createEmail.trim() || !createPassword) {
      setFormError('Name, email, and password are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await adminApi.post('/security/admins', {
        name: createName.trim(),
        email: createEmail.trim(),
        password: createPassword,
        password_confirmation: createPassword,
        role: createRole,
      });
      setShowCreate(false);
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('');
      setCreateRole('support');
      fetchAdmins();
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      const violations = e?.response?.data?.violations;
      setFormError(msg || (violations ? Object.values(violations).flat().join('. ') : '') || 'Failed to create admin.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Admin',
      render: (a: AdminUser) => (
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200">
            {a.name?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-100 truncate">{a.name || '—'}</div>
            <div className="text-xs text-slate-400 truncate">{a.email || '—'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (a: AdminUser) => <Badge color={roleBadge(a.role)}>{a.role || 'readonly'}</Badge>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (a: AdminUser) => <Badge color={a.is_active ? 'active' : 'cancelled'}>{a.is_active ? 'Active' : 'Disabled'}</Badge>,
    },
    {
      key: 'activity_logs_count',
      label: 'Activity Logs',
      render: (a: AdminUser) => <span className="text-slate-400">{a.activity_logs_count ?? 0}</span>,
    },
    {
      key: 'created_at',
      label: 'Created',
      render: (a: AdminUser) => <span className="text-slate-400 whitespace-nowrap">{formatDate(a.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Admin Users</h1>
          <p className="text-sm text-slate-400">Live list of super admin accounts fetched from the server.</p>
        </div>
        <Button
          size="sm"
          onClick={() => { setShowCreate(true); setFormError(''); setCreateRole('support'); }}
          className="self-start sm:self-auto bg-red-600 hover:bg-red-700 text-white font-semibold"
        >
          + Create Admin
        </Button>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(a) => a.id}
          loading={loading}
          emptyTitle="No admin users"
          emptyDescription="There are no super admin accounts yet."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Admin"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} loading={saving}>Create</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Name" value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder="Full name" />
          <Input label="Email" type="email" value={createEmail} onChange={(e) => setCreateEmail(e.target.value)} placeholder="admin@company.com" />
          <Input label="Password" type="password" value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} placeholder="Min 8 characters" />
          <Select
            label="Role"
            value={createRole}
            onChange={(e) => setCreateRole(e.target.value)}
            options={ROLE_OPTIONS}
          />
          {formError && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
        </div>
      </Modal>
    </div>
  );
}