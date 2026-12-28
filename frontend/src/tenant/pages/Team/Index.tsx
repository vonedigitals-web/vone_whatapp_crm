import { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Modal } from '@/shared/components/ui/Modal';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Avatar } from '@/shared/components/ui/Avatar';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatDateTime } from '@/shared/utils/formatters';

interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'agent';
  is_online?: boolean;
  is_active: boolean;
  conversations_count?: number;
  created_at: string;
}

interface AssignmentRules {
  strategy: 'round_robin' | 'load_balance' | 'manual';
  is_active: boolean;
}

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin (Full access, billing & team)' },
  { value: 'manager', label: 'Manager (Manage chats & team)' },
  { value: 'agent', label: 'Agent (Live chat & contacts only)' },
];

const STRATEGY_OPTIONS = [
  { value: 'round_robin', label: '🔄 Round Robin (Distribute evenly in circular order)' },
  { value: 'load_balance', label: '⚖️ Load Balance (Assign to agent with fewest open chats)' },
  { value: 'manual', label: '🖐️ Manual Assignment Only' },
];

export default function Team() {
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite modal
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'manager' | 'agent'>('agent');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);

  // Assignment Rules Modal
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [rules, setRules] = useState<AssignmentRules>({ strategy: 'round_robin', is_active: true });
  const [savingRules, setSavingRules] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);

  const fetchUsers = () => {
    setLoading(true);
    tenantWebApi
      .get<any>('/team')
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray(raw) ? raw : (raw?.data || raw?.users || []);
        setUsers(Array.isArray(list) ? list : []);
      })
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  };

  const fetchRules = () => {
    tenantWebApi.get<any>('/assignment-rules').then((res) => {
      if (res.data) {
        setRules({
          strategy: res.data.strategy || 'round_robin',
          is_active: res.data.is_active !== undefined ? Boolean(res.data.is_active) : true,
        });
      }
    }).catch(() => {});
  };

  useEffect(() => {
    fetchUsers();
    fetchRules();
  }, []);

  const handleInvite = async () => {
    if (!inviteName.trim() || !inviteEmail.trim()) {
      setInviteError('Name and email are required.');
      return;
    }
    setInviting(true);
    setInviteError('');
    try {
      await tenantWebApi.post('/team/invite', {
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setShowInvite(false);
      setInviteName('');
      setInviteEmail('');
      setInviteRole('agent');
      fetchUsers();
    } catch (e: any) {
      setInviteError(e.response?.data?.message || 'Failed to invite user.');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (user: TeamMember, newRole: string) => {
    try {
      await tenantWebApi.patch(`/team/${user.id}`, { role: newRole });
      fetchUsers();
    } catch {
      //
    }
  };

  const handleToggleOnline = async (user: TeamMember) => {
    try {
      await tenantWebApi.patch(`/team/${user.id}/online-status`);
      fetchUsers();
    } catch {
      //
    }
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    try {
      await tenantWebApi.patch('/assignment-rules', rules);
      setShowRulesModal(false);
    } catch {
      //
    } finally {
      setSavingRules(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await tenantWebApi.delete(`/team/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchUsers();
    } catch {
      setDeleteTarget(null);
    }
  };

  const roleBadgeColor = (role: string) => {
    if (role === 'admin') return 'red';
    if (role === 'manager') return 'purple';
    return 'gray';
  };

  return (
    <FeaturePaywall
      featureName="Multi-Agent Team Inbox"
      featureIcon="👨‍💼"
      featureDescription="Invite team members, assign custom roles (Agent, Manager, Admin), and set auto-routing rules."
      minPlan="starter"
    >
      <div className="w-full space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Team Members & Roles</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Manage agents, role-based access control, online statuses, and conversation routing strategies
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowRulesModal(true)}>
              Auto-Assignment Rules
            </Button>
            <Button size="sm" onClick={() => setShowInvite(true)}>
              + Invite Member
            </Button>
          </div>
        </div>

        {/* Overview Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Members</div>
              <div className="text-2xl font-extrabold text-slate-100 mt-1">{users.length}</div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-red-950/60 text-red-400 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
          </Card>
          <Card className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Online Agents</div>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1">
                {users.filter((u) => u.is_online).length}
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-950/60 text-emerald-400 flex items-center justify-center">
              <span className="relative flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
              </span>
            </div>
          </Card>
          <Card className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Routing Strategy</div>
              <div className="text-sm font-bold text-red-400 mt-1 capitalize">
                {rules.is_active ? rules.strategy.replace('_', ' ') : 'Manual'}
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-red-950/60 text-red-400 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </div>
          </Card>
        </div>

      {/* Users Table */}
      {loading ? (
        <div className="flex justify-center py-24"><Spinner size="lg" /></div>
      ) : users.length === 0 ? (
        <EmptyState
          title="No team members yet"
          description="Invite your support agents and sales representatives to get started."
          action={<Button size="sm" onClick={() => setShowInvite(true)}>+ Invite Member</Button>}
        />
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3">Team Member</th>
                <th className="p-3">Role</th>
                <th className="p-3">Online Status</th>
                <th className="p-3">Active Chats</th>
                <th className="p-3">Joined Date</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/50 transition">
                  <td className="p-3 flex items-center gap-3">
                    <Avatar name={u.name} size="sm" />
                    <div>
                      <div className="font-semibold text-slate-100">{u.name}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </div>
                  </td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u, e.target.value)}
                      className="text-xs rounded border border-slate-700 bg-slate-950 text-slate-200 px-2 py-1 font-semibold focus:border-red-500 focus:outline-none"
                    >
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="agent">Agent</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => handleToggleOnline(u)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                        u.is_online
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80 hover:bg-emerald-900/60'
                          : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {u.is_online ? '🟢 Online' : '⚪ Offline'}
                    </button>
                  </td>
                  <td className="p-3 font-semibold text-slate-300">
                    💬 {u.conversations_count || 0} open
                  </td>
                  <td className="p-3 text-slate-400">{formatDateTime(u.created_at)}</td>
                  <td className="p-3 text-right">
                    <Button size="sm" variant="danger" onClick={() => setDeleteTarget(u)}>
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Invite Modal */}
      <Modal open={showInvite} onClose={() => setShowInvite(false)} title="Invite Team Member">
        <div className="space-y-3">
          {inviteError && (
            <div className="p-2.5 bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs rounded-lg">
              {inviteError}
            </div>
          )}
          <Input
            label="Full Name"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder="e.g. John Doe"
          />
          <Input
            label="Email Address"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="john@example.com"
          />
          <Select
            label="Role & Access Level"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as any)}
            options={ROLE_OPTIONS}
          />
          <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setShowInvite(false)}>
              Cancel
            </Button>
            <Button onClick={handleInvite} disabled={inviting}>
              {inviting ? 'Inviting...' : 'Send Invitation'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Assignment Rules Modal */}
      <Modal open={showRulesModal} onClose={() => setShowRulesModal(false)} title="Auto-Assignment Routing Rules">
        <div className="space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed">
            When a new customer messages your WhatsApp number, automatically assign the conversation to an active, online agent.
          </p>

          <Select
            label="Assignment Strategy"
            value={rules.strategy}
            onChange={(e) => setRules({ ...rules, strategy: e.target.value as any })}
            options={STRATEGY_OPTIONS}
          />

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="rules_active"
              checked={rules.is_active}
              onChange={(e) => setRules({ ...rules, is_active: e.target.checked })}
              className="rounded border-slate-700 bg-slate-950 text-red-600 focus:ring-red-500"
            />
            <label htmlFor="rules_active" className="text-xs font-semibold text-slate-300 cursor-pointer">
              Enable Automatic Inbound Conversation Assignment
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setShowRulesModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveRules} disabled={savingRules}>
              {savingRules ? 'Saving...' : 'Save Rules'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Team Member"
        message={`Are you sure you want to remove ${deleteTarget?.name}? They will lose access immediately.`}
        confirmText="Remove"
        danger
      />
    </div>
  </FeaturePaywall>
  );
}
