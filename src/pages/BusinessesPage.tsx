import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CalendarClock, Eye, Search, ShieldCheck, ShieldOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDate, formatDateTime, getEffectiveBusinessStatus } from '../lib/format';
import { Modal, StatusBadge } from '../components/StatusBadge';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import type { BusinessDetails, BusinessListItem, Plan } from '../types/platform';

export function BusinessesPage() {
  const [items, setItems] = useState<BusinessListItem[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDetails, setSelectedDetails] = useState<BusinessDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessListItem | null>(null);
  const [subPlan, setSubPlan] = useState('pro_trial');
  const [subStatus, setSubStatus] = useState('active');
  const [subInterval, setSubInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [trialEndsAt, setTrialEndsAt] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [suspendReason, setSuspendReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_list_businesses', {
      p_search: search.trim(),
      p_status: statusFilter,
      p_plan_code: planFilter,
      p_limit: 100,
      p_offset: 0,
    });
    if (err) {
      setError(err.message);
    } else {
      const res = data as { items: BusinessListItem[]; total: number };
      setItems(res.items || []);
      setTotal(res.total || 0);
    }
    setLoading(false);
  }, [search, statusFilter, planFilter]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  useRealtimeRefresh(
    'admin-businesses-live',
    ['businesses', 'subscriptions', 'sales', 'business_memberships'],
    loadBusinesses
  );

  useEffect(() => {
    supabase.from('plans').select('*').order('monthly_price_cents').then(({ data }) => {
      if (data) setPlans(data as Plan[]);
    });
  }, []);

  const openDetails = async (businessId: string) => {
    const { data, error: err } = await supabase.rpc('admin_get_business_details', {
      p_business_id: businessId,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setSelectedDetails(data as BusinessDetails);
    setDetailsOpen(true);
  };

  const toggleSuspend = async (biz: BusinessListItem) => {
    const effective = getEffectiveBusinessStatus(biz.is_active, biz.subscription_status, biz.trial_ends_at);
    const suspending = effective !== 'suspended';
    let reason: string | null = null;
    if (suspending) {
      reason = window.prompt(`Enter suspension reason for "${biz.name}":`, 'Policy or billing review');
      if (reason === null) return;
    }

    const { error: err } = await supabase.rpc('admin_update_business_status', {
      p_business_id: biz.id,
      p_is_active: !suspending,
      p_subscription_status: suspending ? 'suspended' : 'active',
      p_reason: reason,
    });

    if (err) {
      setError(err.message);
      return;
    }
    await loadBusinesses();
  };

  const openManageSub = (biz: BusinessListItem) => {
    setEditingBiz(biz);
    setSubPlan(biz.plan_code || 'pro_trial');
    setSubStatus(biz.subscription_status || 'trialing');
    setSubInterval(biz.billing_interval || 'monthly');
    setTrialEndsAt(biz.trial_ends_at ? biz.trial_ends_at.slice(0, 10) : '');
    setPeriodEnd(biz.current_period_end ? biz.current_period_end.slice(0, 10) : '');
    setSuspendReason(biz.suspended_reason || '');
    setSubModalOpen(true);
  };

  const saveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBiz) return;
    setSaving(true);
    const { error: err } = await supabase.rpc('admin_manage_subscription', {
      p_business_id: editingBiz.id,
      p_plan_code: subPlan,
      p_status: subStatus,
      p_billing_interval: subInterval,
      p_trial_ends_at: trialEndsAt ? new Date(`${trialEndsAt}T23:59:59Z`).toISOString() : null,
      p_current_period_end: periodEnd ? new Date(`${periodEnd}T23:59:59Z`).toISOString() : null,
      p_reason: subStatus === 'suspended' ? suspendReason : null,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSubModalOpen(false);
    await loadBusinesses();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Business Management</h1>
          <p className="text-sm text-slate-400">
            {total} registered tenant businesses • Isolated tenant views &amp; subscription controls
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business name, email, or phone..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-4 py-2 text-sm text-white outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="trialing">Trialing</option>
          <option value="expired">Expired</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
        >
          <option value="all">All Plans</option>
          {plans.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Businesses Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Business</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Usage</th>
                <th className="px-5 py-3.5">Trial / Period End</th>
                <th className="px-5 py-3.5">Registered</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading businesses...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No businesses match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((biz) => {
                  const effective = getEffectiveBusinessStatus(
                    biz.is_active,
                    biz.subscription_status,
                    biz.trial_ends_at
                  );
                  return (
                    <tr key={biz.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium text-white">{biz.name}</p>
                            <p className="text-xs text-slate-400">
                              {biz.business_type} • {biz.email || biz.phone || 'No contact'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-medium text-slate-200">{biz.plan_name || biz.plan_code || '—'}</span>
                        <p className="text-xs text-slate-500 capitalize">{biz.billing_interval || 'monthly'}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={effective} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300">
                        {biz.branch_count} branches • {biz.register_count} registers
                        <p className="text-slate-500">
                          {biz.member_count} staff • {biz.sales_count} sales
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300">
                        {effective === 'trialing'
                          ? `Trial: ${formatDate(biz.trial_ends_at)}`
                          : formatDate(biz.current_period_end || biz.trial_ends_at)}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400">{formatDate(biz.created_at)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openDetails(biz.id)}
                            title="View Details"
                            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openManageSub(biz)}
                            title="Manage Trial & Subscription"
                            className="rounded-lg border border-slate-700 p-1.5 text-sky-300 hover:bg-slate-800"
                          >
                            <CalendarClock className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => toggleSuspend(biz)}
                            title={effective === 'suspended' ? 'Activate Business' : 'Suspend Business'}
                            className={`rounded-lg border p-1.5 ${
                              effective === 'suspended'
                                ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                                : 'border-rose-500/40 text-rose-300 hover:bg-rose-500/15'
                            }`}
                          >
                            {effective === 'suspended' ? (
                              <ShieldCheck className="h-4 w-4" />
                            ) : (
                              <ShieldOff className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Business Details Modal */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={selectedDetails?.business.name || 'Business Details'}
        maxWidth="max-w-3xl"
      >
        {selectedDetails && (
          <div className="space-y-6 text-sm">
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-400">Type</p>
                <p className="font-medium text-white">{selectedDetails.business.business_type}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Email</p>
                <p className="font-medium text-white">{selectedDetails.business.email || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Phone</p>
                <p className="font-medium text-white">{selectedDetails.business.phone || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Registered</p>
                <p className="font-medium text-white">{formatDate(selectedDetails.business.created_at)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Plan &amp; Status</p>
                <p className="font-medium text-white">
                  {selectedDetails.subscription?.plan_name || '—'} ({selectedDetails.subscription?.status || '—'})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Last Sale</p>
                <p className="font-medium text-white">{formatDateTime(selectedDetails.summary.last_sale_at)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                ['Branches', selectedDetails.summary.branch_count],
                ['Registers', selectedDetails.summary.register_count],
                ['Staff', selectedDetails.summary.member_count],
                ['Products', selectedDetails.summary.product_count],
                ['Sales', selectedDetails.summary.sales_count],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-center">
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className="mt-1 text-lg font-bold text-white">{val}</p>
                </div>
              ))}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-white">Members ({selectedDetails.members.length})</h4>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-800 divide-y divide-slate-800">
                {selectedDetails.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-4 py-2 text-xs">
                    <div>
                      <span className="font-medium text-white">{m.full_name || 'Unnamed User'}</span>
                      <span className="ml-2 text-slate-400">{m.email || m.phone}</span>
                    </div>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">{m.role_name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-white">Subscription Invoices ({selectedDetails.invoices.length})</h4>
              {selectedDetails.invoices.length === 0 ? (
                <p className="text-xs text-slate-400">No subscription invoices yet.</p>
              ) : (
                <div className="rounded-xl border border-slate-800 divide-y divide-slate-800">
                  {selectedDetails.invoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="text-white">{formatCurrency(inv.amount_cents, inv.currency)}</span>
                      <StatusBadge status={inv.status} />
                      <span className="text-slate-400">{formatDate(inv.billed_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Manage Subscription / Trial Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        title={`Manage Subscription — ${editingBiz?.name || ''}`}
      >
        <form onSubmit={saveSubscription} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Subscription Plan</label>
            <select
              value={subPlan}
              onChange={(e) => setSubPlan(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            >
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} ({formatCurrency(p.monthly_price_cents)}/mo)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Status</label>
              <select
                value={subStatus}
                onChange={(e) => setSubStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="trialing">Trialing</option>
                <option value="active">Active</option>
                <option value="past_due">Past Due</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
                <option value="canceled">Canceled</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Billing Interval</label>
              <select
                value={subInterval}
                onChange={(e) => setSubInterval(e.target.value as 'monthly' | 'yearly')}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Trial Ends At</label>
              <input
                type="date"
                value={trialEndsAt}
                onChange={(e) => setTrialEndsAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Subscription Expiry</label>
              <input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          {subStatus === 'suspended' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Suspension Reason</label>
              <input
                type="text"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Reason for suspension"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
