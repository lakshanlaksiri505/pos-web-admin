import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime } from '../lib/format';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import type { PlatformActivity } from '../types/platform';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<PlatformActivity[]>([]);
  const [targetFilter, setTargetFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setError(null);
    let query = supabase
      .from('platform_audit_logs')
      .select('id, action, target_type, target_id, business_id, metadata, created_at, platform_admins(email, full_name), businesses(name)')
      .order('created_at', { ascending: false })
      .limit(100);

    if (targetFilter !== 'all') {
      query = query.eq('target_type', targetFilter);
    }

    const { data, error: err } = await query;
    if (err) {
      setError(err.message);
    } else {
      const mapped = (data || []).map((row: Record<string, unknown>) => {
        const pa = row.platform_admins as { email?: string; full_name?: string } | null;
        const biz = row.businesses as { name?: string } | null;
        return {
          id: String(row.id),
          action: String(row.action),
          target_type: String(row.target_type),
          target_id: row.target_id ? String(row.target_id) : null,
          business_id: row.business_id ? String(row.business_id) : null,
          business_name: biz?.name ?? null,
          actor_email: pa?.email ?? null,
          actor_name: pa?.full_name ?? null,
          metadata: (row.metadata as Record<string, unknown>) || {},
          created_at: String(row.created_at),
        };
      });
      setLogs(mapped);
    }
    setLoading(false);
  }, [targetFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useRealtimeRefresh('admin-audit-logs-live', ['platform_audit_logs'], loadLogs);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Audit Logs</h1>
          <p className="text-sm text-slate-400">Immutable record of all sensitive platform administrator actions</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            <option value="all">All Targets</option>
            <option value="business">Business</option>
            <option value="subscription">Subscription</option>
            <option value="plan">Plan</option>
            <option value="platform_admin">Platform Admin</option>
            <option value="platform_settings">Settings</option>
            <option value="auth">Auth</option>
          </select>
          <button
            onClick={loadLogs}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Metadata</th>
                <th className="px-5 py-3.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    No audit log entries found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="px-5 py-3.5 font-medium text-white">
                      <span className="inline-flex items-center gap-2">
                        <Activity className="h-3.5 w-3.5 text-indigo-400" />
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300">
                      {log.actor_name || log.actor_email || 'System'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300">
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">{log.target_type}</span>
                      {log.business_name && <span className="ml-2 text-slate-300">{log.business_name}</span>}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-400 max-w-xs truncate">
                      {JSON.stringify(log.metadata)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">{formatDateTime(log.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
