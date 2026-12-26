import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  RefreshCw,
  ShieldOff,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDateTime } from '../lib/format';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import type { DashboardMetrics } from '../types/platform';

export function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_get_dashboard_metrics');
    if (err) {
      setError(err.message);
    } else {
      setMetrics(data as DashboardMetrics);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useRealtimeRefresh(
    'admin-dashboard-live',
    ['businesses', 'subscriptions', 'subscription_invoices', 'user_profiles', 'platform_audit_logs'],
    loadMetrics
  );

  const cards = metrics
    ? [
        { label: 'Total Businesses', value: metrics.total_businesses, icon: Building2, color: 'text-indigo-400 bg-indigo-500/10' },
        { label: 'Active Businesses', value: metrics.active_businesses, icon: CheckCircle2, color: 'text-emerald-400 bg-emerald-500/10' },
        { label: 'Trial Businesses', value: metrics.trial_businesses, icon: Clock, color: 'text-sky-400 bg-sky-500/10' },
        { label: 'Expired Businesses', value: metrics.expired_businesses, icon: AlertTriangle, color: 'text-orange-400 bg-orange-500/10' },
        { label: 'Suspended Businesses', value: metrics.suspended_businesses, icon: ShieldOff, color: 'text-rose-400 bg-rose-500/10' },
        { label: 'Total Registered Users', value: metrics.total_users, icon: Users, color: 'text-violet-400 bg-violet-500/10' },
        { label: 'Monthly Recurring Revenue', value: formatCurrency(metrics.mrr_cents), icon: DollarSign, color: 'text-emerald-400 bg-emerald-500/10' },
        { label: 'Total Collected Revenue', value: formatCurrency(metrics.total_revenue_cents), icon: DollarSign, color: 'text-teal-400 bg-teal-500/10' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Platform Overview</h1>
          <p className="text-sm text-slate-400">Real-time SaaS tenant health, revenue, and platform activity</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
          <button
            onClick={loadMetrics}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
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

      {loading && !metrics ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">{c.label}</span>
                  <div className={`rounded-xl p-2 ${c.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 text-2xl font-bold text-white">{c.value}</p>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="mb-4 flex items-center gap-2">
          <Activity className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">Recent Platform Activities</h2>
        </div>

        {!metrics?.recent_activities?.length ? (
          <p className="text-sm text-slate-400">No platform administrative activities recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {metrics.recent_activities.map((act) => (
              <div key={act.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <span className="font-medium text-white">{act.action}</span>
                  {act.business_name && (
                    <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-xs text-indigo-300">
                      {act.business_name}
                    </span>
                  )}
                  <p className="mt-0.5 text-xs text-slate-400">
                    By {act.actor_name || act.actor_email || 'System'} • Target: {act.target_type}
                  </p>
                </div>
                <span className="text-xs text-slate-500">{formatDateTime(act.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
