import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Pagination } from '@/shared/components/ui/Pagination';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Select } from '@/shared/components/ui/Select';
import { Button } from '@/shared/components/ui/Button';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatDate, timeAgo } from '@/shared/utils/formatters';

interface AccountRow {
  id: number;
  tenant_id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  is_online: boolean;
  max_concurrent_chats?: number;
  created_at: string;
  last_login_at?: string | null;
  tenant?: {
    id: number;
    business_name?: string | null;
    name?: string | null;
    slug: string;
    status: string;
  } | null;
}

interface Paginated {
  data: AccountRow[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'agent', label: 'Agent' },
];

export default function UserAccounts() {
  const [rows, setRows] = useState<AccountRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<AccountRow | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    adminApi
      .get<Paginated>('/users', {
        params: {
          search: search || undefined,
          role: role || undefined,
          status: status || undefined,
          page,
        },
      })
      .then((res) => {
        setRows(res.data.data);
        setMeta(res.data.meta);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [search, role, status, page]);

  useEffect(() => {
    const timer = setTimeout(fetchUsers, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchUsers, search]);

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/users/${deleteTarget.id}`);
      setMessage({ text: `User ${deleteTarget.name} deleted successfully.`, type: 'success' });
      fetchUsers();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to delete user.', type: 'error' });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    try {
      const res = await adminApi.delete<{ message: string; deleted_count: number }>('/users');
      setMessage({
        text: res.data.message || 'All user accounts have been deleted.',
        type: 'success',
      });
      fetchUsers();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to delete all users.', type: 'error' });
    } finally {
      setDeleting(false);
      setConfirmDeleteAll(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (r: AccountRow) => (
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold">
              {r.name?.[0]?.toUpperCase() || '?'}
            </div>
            {r.is_online && (
              <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-slate-900" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-100 truncate">{r.name || '—'}</div>
            <div className="text-xs text-slate-400 truncate">{r.email || '—'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'tenant',
      label: 'Tenant',
      render: (r: AccountRow) => {
        const tname = r.tenant?.business_name || r.tenant?.name || '—';
        return r.tenant ? (
          <Link to={`/admin/tenants/${r.tenant_id}`} className="font-medium text-red-400 hover:text-red-300 hover:underline">
            {tname}
          </Link>
        ) : (
          <span className="text-slate-500">—</span>
        );
      },
    },
    {
      key: 'role',
      label: 'Role',
      render: (r: AccountRow) => (
        <Badge color={r.role === 'admin' ? 'trial' : r.role === 'manager' ? 'open' : 'pending'}>{r.role || 'agent'}</Badge>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r: AccountRow) => (
        <div className="flex items-center gap-1.5">
          <Badge color={r.is_active ? 'active' : 'cancelled'}>{r.is_active ? 'Active' : 'Disabled'}</Badge>
          {r.is_online && <Badge color="completed">Online</Badge>}
        </div>
      ),
    },
    {
      key: 'last_login_at',
      label: 'Last Login',
      render: (r: AccountRow) => <span className="text-slate-400 whitespace-nowrap">{timeAgo(r.last_login_at)}</span>,
    },
    {
      key: 'created_at',
      label: 'Joined',
      render: (r: AccountRow) => <span className="text-slate-400 whitespace-nowrap">{formatDate(r.created_at)}</span>,
    },
    {
      key: 'actions',
      label: '',
      render: (r: AccountRow) => (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="text-xs font-medium text-red-400 hover:text-red-300 hover:underline px-2 py-1 rounded transition-colors"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`p-3 rounded-lg text-sm flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80'
              : 'bg-red-950/60 text-red-300 border border-red-800/80'
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-xs font-semibold ml-3 hover:opacity-75"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">User Accounts</h1>
          <p className="text-sm text-slate-400">All users across every tenant.</p>
        </div>
        {rows.length > 0 && (
          <Button
            size="sm"
            variant="danger"
            onClick={() => setConfirmDeleteAll(true)}
            className="self-start sm:self-auto"
          >
            🗑️ Delete All Users
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-full sm:max-w-sm flex-1">
          <SearchBar value={search} onChange={setSearch} placeholder="Search by name or email..." />
        </div>
        <div className="w-full sm:w-48">
          <Select
            label=""
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            options={ROLE_OPTIONS}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            label=""
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'disabled', label: 'Disabled' },
            ]}
          />
        </div>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No user accounts"
          emptyDescription="There are no user accounts matching the current filters."
        />
        <div className="mt-4">
          <Pagination page={page} lastPage={meta.last_page} onPageChange={setPage} />
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteOne}
        title="Delete User Account"
        message={`Are you sure you want to delete ${deleteTarget?.name} (${deleteTarget?.email})? All active sessions and chat assignments will be removed.`}
        confirmText="Delete"
        danger
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onCancel={() => setConfirmDeleteAll(false)}
        onConfirm={handleDeleteAll}
        title="Delete ALL User Accounts"
        message="Are you sure you want to remove ALL user accounts across every tenant? All user sessions, demo users, and credentials will be permanently wiped. This cannot be undone."
        confirmText="Yes, Delete All Users"
        danger
      />
    </div>
  );
}
