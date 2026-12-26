import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Edit3, Plus, Receipt } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDate } from '../lib/format';
import { Modal, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import type { Plan, SubscriptionInvoice } from '../types/platform';

const PLAN_FEATURES: Array<{ key: string; label: string }> = [
  { key: 'multi_branch', label: 'Multi-Branch Support' },
  { key: 'advanced_reports', label: 'Advanced Reports & Analytics' },
  { key: 'inventory_transfers', label: 'Branch Stock Transfers' },
  { key: 'quotations', label: 'Quotations & Proforma Invoices' },
  { key: 'customer_credit', label: 'Customer Credit & Advances' },
  { key: 'suppliers_purchases', label: 'Suppliers & Purchase Orders' },
  { key: 'expenses_tracking', label: 'Expenses & Income Tracking' },
  { key: 'barcode_printing', label: 'Barcode & Thermal Receipt Printing' },
  { key: 'offline_sync', label: 'Offline Mode & Auto Sync' },
  { key: 'role_permissions', label: 'Custom Staff Roles & Permissions' },
  { key: 'cloud_backup', label: 'Automated Cloud Backups' },
  { key: 'api_access', label: 'API & Webhook Access' },
];

const DEFAULT_FEATURES: Record<string, boolean> = Object.fromEntries(
  PLAN_FEATURES.map((f) => [f.key, false])
);

export function SubscriptionsPage() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';

  const [plans, setPlans] = useState<Plan[]>([]);
  const [invoices, setInvoices] = useState<SubscriptionInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [monthlyDollars, setMonthlyDollars] = useState('15');
  const [yearlyDollars, setYearlyDollars] = useState('144');
  const [maxBranches, setMaxBranches] = useState(1);
  const [maxDevices, setMaxDevices] = useState(2);
  const [maxRegisters, setMaxRegisters] = useState(2);
  const [maxStaff, setMaxStaff] = useState(5);
  const [features, setFeatures] = useState<Record<string, boolean>>(DEFAULT_FEATURES);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    const [{ data: planRows, error: pErr }, { data: invRows, error: iErr }] = await Promise.all([
      supabase.from('plans').select('*').order('monthly_price_cents'),
      supabase
        .from('subscription_invoices')
        .select('*, businesses(name)')
        .order('billed_at', { ascending: false })
        .limit(50),
    ]);

    if (pErr) setError(pErr.message);
    if (iErr) setError(iErr.message);
    setPlans((planRows as Plan[]) || []);
    setInvoices((invRows as SubscriptionInvoice[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(
    'admin-subscriptions-live',
    ['plans', 'subscriptions', 'subscription_invoices'],
    loadData
  );

  const openNewPlan = () => {
    setCode('');
    setName('');
    setMonthlyDollars('29');
    setYearlyDollars('290');
    setMaxBranches(3);
    setMaxDevices(6);
    setMaxRegisters(6);
    setMaxStaff(15);
    setFeatures({
      ...DEFAULT_FEATURES,
      multi_branch: true,
      advanced_reports: true,
      offline_sync: true,
      barcode_printing: true,
    });
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: Plan) => {
    setCode(p.code);
    setName(p.name);
    setMonthlyDollars(String((p.monthly_price_cents || 0) / 100));
    setYearlyDollars(String((p.yearly_price_cents || 0) / 100));
    setMaxBranches(p.max_branches);
    setMaxDevices(p.max_devices);
    setMaxRegisters(p.max_registers);
    setMaxStaff(p.max_staff);
    setFeatures({
      ...DEFAULT_FEATURES,
      ...(p.features || {}),
    });
    setPlanModalOpen(true);
  };

  const toggleFeature = (key: string) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.rpc('admin_upsert_plan', {
      p_code: code.trim().toLowerCase().replace(/\s+/g, '_'),
      p_name: name.trim(),
      p_monthly_price_cents: Math.round(Number(monthlyDollars) * 100),
      p_yearly_price_cents: Math.round(Number(yearlyDollars) * 100),
      p_max_branches: Number(maxBranches),
      p_max_devices: Number(maxDevices),
      p_max_registers: Number(maxRegisters),
      p_max_staff: Number(maxStaff),
      p_features: features,
    });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setPlanModalOpen(false);
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Subscriptions &amp; Plans</h1>
          <p className="text-sm text-slate-400">Configure SaaS plans, limits, feature flags, and payment history</p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={openNewPlan}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Create Plan
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <div key={p.code} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] font-mono text-indigo-300">
                    {p.code}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-white">{p.name}</h3>
                </div>
                {isSuperAdmin && (
                  <button
                    onClick={() => openEditPlan(p)}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-2xl font-bold text-white">{formatCurrency(p.monthly_price_cents)}</span>
                <span className="text-xs text-slate-400">/ month • {formatCurrency(p.yearly_price_cents)} / year</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-slate-300">
                <div className="rounded-lg bg-slate-950/60 px-3 py-2">Branches: {p.max_branches}</div>
                <div className="rounded-lg bg-slate-950/60 px-3 py-2">Devices: {p.max_devices}</div>
                <div className="rounded-lg bg-slate-950/60 px-3 py-2">Registers: {p.max_registers}</div>
                <div className="rounded-lg bg-slate-950/60 px-3 py-2">Staff: {p.max_staff}</div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-800 pt-4">
              {Object.entries(p.features || {}).map(([key, enabled]) => (
                <span
                  key={key}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    enabled
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-500 line-through'
                  }`}
                >
                  {key.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Payment History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">Subscription Payment History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="py-3 pr-4">Business</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Billed Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Loading payment history...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    No subscription invoices recorded yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 pr-4 font-medium text-white">
                      <span className="inline-flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-slate-500" />
                        {inv.businesses?.name || inv.business_id}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-200">{formatCurrency(inv.amount_cents, inv.currency)}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{formatDate(inv.billed_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={code ? `Edit Plan: ${code}` : 'Create Subscription Plan'}
      >
        <form onSubmit={handleSavePlan} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Plan Code</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="growth"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Display Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Growth Plan"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Monthly Price (USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={monthlyDollars}
                onChange={(e) => setMonthlyDollars(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Yearly Price (USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={yearlyDollars}
                onChange={(e) => setYearlyDollars(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Max Branches</label>
              <input
                type="number"
                min="1"
                value={maxBranches}
                onChange={(e) => setMaxBranches(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Max Devices</label>
              <input
                type="number"
                min="1"
                value={maxDevices}
                onChange={(e) => setMaxDevices(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Max Registers</label>
              <input
                type="number"
                min="1"
                value={maxRegisters}
                onChange={(e) => setMaxRegisters(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Max Staff</label>
              <input
                type="number"
                min="1"
                value={maxStaff}
                onChange={(e) => setMaxStaff(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-300">Enabled Features</p>
              <button
                type="button"
                onClick={() => {
                  const allEnabled = PLAN_FEATURES.every((f) => features[f.key]);
                  setFeatures(
                    Object.fromEntries(PLAN_FEATURES.map((f) => [f.key, !allEnabled]))
                  );
                }}
                className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
              >
                {PLAN_FEATURES.every((f) => features[f.key]) ? 'Uncheck All' : 'Enable All'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PLAN_FEATURES.map((f) => (
                <label key={f.key} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(features[f.key])}
                    onChange={() => toggleFeature(f.key)}
                  />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Plan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
