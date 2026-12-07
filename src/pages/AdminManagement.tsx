import React, { useEffect, useState } from 'react';
import { Check, Copy, Trash2, UserPlus } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createAdminInvite,
  fetchAdminTeam,
  removeAdminMember,
  updateAdminRole,
} from '../services/adminService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatDateTime } from '../utils/formatters';
import type { AdminInvitation, AdminRole, AdminUser } from '../types';

export default function AdminManagement() {
  const { admin } = useAuth();
  const { showToast } = useToast();

  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [invitations, setInvitations] = useState<AdminInvitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [latestInviteLink, setLatestInviteLink] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [removingAdmin, setRemovingAdmin] = useState<AdminUser | null>(null);

  const loadTeam = async () => {
    try {
      const team = await fetchAdminTeam();
      setAdmins(team.admins);
      setInvitations(team.invitations);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load administrators.', 'error');
    }
  };

  useEffect(() => {
    if (admin?.role === 'OWNER') {
      loadTeam();
    }
  }, [admin?.role]);

  if (admin?.role !== 'OWNER') {
    return (
      <AdminLayout title="Admin Management" breadcrumb="Admin / Restricted">
        <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-8 text-center max-w-lg mx-auto">
          <h2 className="font-display text-lg font-semibold text-white">Owner Role Required</h2>
          <p className="mt-2 text-sm text-[#E8DDCE]/75">
            Only the website owner can invite or remove administrators.
          </p>
        </div>
      </AdminLayout>
    );
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setLatestInviteLink(null);
    try {
      const res = await createAdminInvite(inviteEmail);
      const url = `${window.location.origin}/admin/login?invite=${encodeURIComponent(
        res.invite_token
      )}&email=${encodeURIComponent(res.invitation.email)}`;
      setLatestInviteLink(url);
      setInviteEmail('');
      showToast('Administrator invitation created.', 'success');
      await loadTeam();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create invitation.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: AdminUser, role: AdminRole) => {
    try {
      await updateAdminRole(member.id, role);
      setAdmins((prev) => prev.map((a) => (a.id === member.id ? { ...a, role } : a)));
      showToast(`Updated role for ${member.email} to ${role}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update role.', 'error');
    }
  };

  const handleRemoveAdmin = async () => {
    if (!removingAdmin) return;
    try {
      await removeAdminMember(removingAdmin.id);
      setAdmins((prev) => prev.filter((a) => a.id !== removingAdmin.id));
      showToast(`Removed ${removingAdmin.email}.`, 'success');
      setRemovingAdmin(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove administrator.', 'error');
    }
  };

  return (
    <AdminLayout title="Admin Management" breadcrumb="Admin / Admin Management">
      <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Invite Administrator</h2>
          <p className="mt-1 text-xs text-[#E8DDCE]/70">
            Generate a 48-hour expiring invitation link. Only invited administrators can activate
            accounts and access the dashboard.
          </p>
        </div>

        <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="admin@example.com"
            className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
          />
          <button
            type="submit"
            disabled={inviting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
          >
            <UserPlus className="h-4 w-4" />
            {inviting ? 'Generating...' : 'Invite Admin'}
          </button>
        </form>

        {latestInviteLink && (
          <div className="rounded-xl border border-[#795B45]/50 bg-[#111111] p-4 space-y-2">
            <div className="text-xs font-semibold text-white">
              Shareable Invitation Link (Shown Once)
            </div>
            <div className="flex items-center justify-between gap-2 font-mono text-xs text-[#E8DDCE]">
              <span className="truncate">{latestInviteLink}</span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(latestInviteLink);
                  setCopiedInvite(true);
                  window.setTimeout(() => setCopiedInvite(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded bg-[#29231F] px-3 py-1.5 text-white shrink-0"
              >
                {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedInvite ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#29231F]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#E8DDCE]/65 mb-3">
            Authorized Administrators ({admins.length})
          </h3>
          <div className="space-y-2">
            {admins.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#29231F] bg-[#111111] px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-medium text-white">{member.email}</div>
                  <div className="text-[11px] text-[#E8DDCE]/55">
                    Joined {formatDateTime(member.created_at)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={member.role}
                    disabled={member.auth_user_id === admin.auth_user_id}
                    onChange={(e) => handleRoleChange(member, e.target.value as AdminRole)}
                    className="rounded-lg border border-[#29231F] bg-[#181513] px-2.5 py-1.5 text-xs text-white disabled:opacity-60"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="OWNER">OWNER</option>
                  </select>
                  {member.auth_user_id !== admin.auth_user_id && (
                    <button
                      type="button"
                      onClick={() => setRemovingAdmin(member)}
                      className="rounded-lg border border-[#29231F] p-2 text-red-400 hover:bg-red-950/50"
                      aria-label={`Remove ${member.email}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {invitations.length > 0 && (
          <div className="pt-4 border-t border-[#29231F]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#E8DDCE]/65 mb-3">
              Invitation History
            </h3>
            <div className="space-y-2">
              {invitations.map((inv) => {
                const expired = !inv.accepted_at && new Date(inv.expires_at) <= new Date();
                const statusLabel = inv.accepted_at
                  ? 'Accepted'
                  : expired
                    ? 'Expired'
                    : 'Pending';
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#29231F] bg-[#111111] px-4 py-2.5 text-xs"
                  >
                    <span className="text-white">{inv.email}</span>
                    <span className="text-[#E8DDCE]/65 tabular-nums">
                      {statusLabel} · Expires {formatDateTime(inv.expires_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(removingAdmin)}
        title="Remove Administrator?"
        description={`Revoke dashboard access for ${removingAdmin?.email}?`}
        confirmLabel="Remove"
        destructive
        onConfirm={handleRemoveAdmin}
        onCancel={() => setRemovingAdmin(null)}
      />
    </AdminLayout>
  );
}
