import React, { useCallback, useEffect, useState } from 'react';
import { Search, Shield, ShieldPlus, UserCheck, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDate, formatDateTime } from '../lib/format';
import { Modal, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import type { PlatformAdmin, PlatformAdminRole, PlatformUserItem } from '../types/platform';

export function UsersPage() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';

  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [admins, setAdmins] = useState<PlatformAdmin[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminRole, setAdminRole] = useState<PlatformAdminRole>('platform_support');
  const [mfaEnforced, setMfaEnforced] = useState(true);
  const [createNewAuth, setCreateNewAuth] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadUsersAndAdmins = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [{ data: usersRes, error: uErr }, { data: adminRows, error: aErr }] = await Promise.all([
      supabase.rpc('admin_list_platform_users', { p_search: search.trim(), p_limit: 100, p_offset: 0 }),
      supabase.from('platform_admins').select('*').order('created_at', { ascending: false }),
    ]);

    if (uErr) setError(uErr.message);
    if (aErr) setError(aErr.message);
    if (usersRes) {
      setUsers((usersRes as { items: PlatformUserItem[] }).items || []);
    }
    setAdmins((adminRows as PlatformAdmin[]) || []);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    loadUsersAndAdmins();
  }, [loadUsersAndAdmins]);

  useRealtimeRefresh(
    'admin-users-live',
    ['user_profiles', 'business_memberships', 'platform_admins'],
    loadUsersAndAdmins
  );

  const toggleAdminActive = async (pa: PlatformAdmin) => {
    if (!isSuperAdmin) return;
    const { error: err } = await supabase.rpc('admin_upsert_platform_admin', {
      p_user_id: pa.user_id,
      p_email: pa.email,
      p_full_name: pa.full_name,
      p_role: pa.role,
      p_is_active: !pa.is_active,
      p_mfa_enforced: pa.mfa_enforced,
    });
    if (err) {
      setError(err.message);
      return;
    }
    await loadUsersAndAdmins();
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    if (createNewAuth) {
      const { data, error: fnErr } = await supabase.functions.invoke('admin-actions', {
        body: {
          action: 'create_platform_admin',
          email: adminEmail.trim(),
          password: adminPassword,
          full_name: adminName.trim(),
          role: adminRole,
          mfa_enforced: mfaEnforced,
        },
      });
      if (fnErr || data?.error) {
        setError(fnErr?.message || data?.error || 'Failed to create admin via Edge Function');
        setSaving(false);
        return;
      }
    } else {
      const { error: rpcErr } = await supabase.rpc('admin_upsert_platform_admin', {
        p_user_id: targetUserId.trim(),
        p_email: adminEmail.trim(),
        p_full_name: adminName.trim(),
        p_role: adminRole,
        p_is_active: true,
        p_mfa_enforced: mfaEnforced,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setAdminModalOpen(false);
    await loadUsersAndAdmins();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Users &amp; Platform Administrators</h1>
          <p className="text-sm text-slate-400">
            Manage platform administrator accounts and inspect tenant business memberships
          </p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={() => {
              setCreateNewAuth(true);
              setAdminEmail('');
              setAdminName('');
              setAdminPassword('');
              setAdminRole('platform_support');
              setAdminModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <ShieldPlus className="h-4 w-4" />
            Add Platform Admin
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Platform Admins Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="mb-4 flex items-center gap-2">
          <Shield className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">Authorized Platform Administrators</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="py-3 pr-4">Administrator</th>
                <th className="py-3 pr-4">Role</th>
                <th className="py-3 pr-4">2FA Enforced</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Last Login</th>
                {isSuperAdmin && <th className="py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {admins.map((pa) => (
                <tr key={pa.id}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-white">{pa.full_name}</p>
                    <p className="text-xs text-slate-400">{pa.email}</p>
                  </td>
                  <td className="py-3 pr-4 capitalize text-indigo-300">{pa.role.replace('_', ' ')}</td>
                  <td className="py-3 pr-4 text-xs text-slate-300">{pa.mfa_enforced ? 'Required' : 'Optional'}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={pa.is_active ? 'active' : 'suspended'} label={pa.is_active ? 'Active' : 'Disabled'} />
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-400">{formatDateTime(pa.last_login_at)}</td>
                  {isSuperAdmin && (
                    <td className="py-3 text-right">
                      {pa.user_id !== admin?.user_id && (
                        <button
                          onClick={() => toggleAdminActive(pa)}
                          className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          {pa.is_active ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Platform Users & Business Memberships */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">Registered Platform Users &amp; Memberships</h2>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-4 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="py-3 pr-4">User</th>
                <th className="py-3 pr-4">Business Memberships</th>
                <th className="py-3 pr-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-400">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">{u.full_name}</span>
                        {u.is_platform_admin && (
                          <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-300">
                            <UserCheck className="h-3 w-3" /> Admin
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">{u.email || u.phone || u.id}</p>
                    </td>
                    <td className="py-3 pr-4">
                      {u.memberships.length === 0 ? (
                        <span className="text-xs text-slate-500">No business memberships</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {u.memberships.map((m) => (
                            <span
                              key={`${u.id}-${m.business_id}`}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                            >
                              {m.business_name} • <span className="text-indigo-300">{m.role_name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-400">{formatDate(u.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Platform Admin Modal */}
      <Modal open={adminModalOpen} onClose={() => setAdminModalOpen(false)} title="Add Platform Administrator">
        <form onSubmit={handleSaveAdmin} className="space-y-4 text-sm">
          <div className="flex gap-2 rounded-xl bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setCreateNewAuth(true)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium ${
                createNewAuth ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              Create New Admin Account
            </button>
            <button
              type="button"
              onClick={() => setCreateNewAuth(false)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium ${
                !createNewAuth ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              Promote Existing User ID
            </button>
          </div>

          {!createNewAuth && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Auth User UUID</label>
              <input
                type="text"
                required
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="00000000-0000-0000-0000-000000000000"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono text-xs"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>

          {createNewAuth && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Initial Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Platform Role</label>
            <select
              value={adminRole}
              onChange={(e) => setAdminRole(e.target.value as PlatformAdminRole)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            >
              <option value="super_admin">Super Admin (Full Control)</option>
              <option value="platform_support">Platform Support</option>
              <option value="billing_admin">Billing Admin</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-200">
            <input type="checkbox" checked={mfaEnforced} onChange={(e) => setMfaEnforced(e.target.checked)} />
            Enforce 2FA (TOTP) for this administrator
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdminModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Admin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
