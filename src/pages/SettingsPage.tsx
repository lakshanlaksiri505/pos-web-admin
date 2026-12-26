import React, { useEffect, useState } from 'react';
import { Save, Settings as SettingsIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Plan } from '../types/platform';

export function SettingsPage() {
  const { admin, settings, refreshSettings } = useAuth();
  const isSuperAdmin = admin?.role === 'super_admin';

  const [plans, setPlans] = useState<Plan[]>([]);
  const [platformName, setPlatformName] = useState('CloudPOS SaaS');
  const [logoUrl, setLogoUrl] = useState('');
  const [supportEmail, setSupportEmail] = useState('support@cloudpos.local');
  const [defaultPlan, setDefaultPlan] = useState('pro_trial');
  const [defaultTrialDays, setDefaultTrialDays] = useState(7);
  const [notifyNewBiz, setNotifyNewBiz] = useState(true);
  const [notifyExpiry, setNotifyExpiry] = useState(true);
  const [notifyPaymentFailed, setNotifyPaymentFailed] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [require2fa, setRequire2fa] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState(60);
  const [allowSelfReg, setAllowSelfReg] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('plans').select('*').order('monthly_price_cents').then(({ data }) => {
      if (data) setPlans(data as Plan[]);
    });
  }, []);

  useEffect(() => {
    if (!settings) return;
    setPlatformName(settings.platform_name);
    setLogoUrl(settings.platform_logo_url || '');
    setSupportEmail(settings.support_email);
    setDefaultPlan(settings.default_plan_code);
    setDefaultTrialDays(settings.default_trial_days);
    setNotifyNewBiz(settings.notify_new_business);
    setNotifyExpiry(settings.notify_subscription_expiry);
    setNotifyPaymentFailed(settings.notify_payment_failed);
    setMaintenanceMode(settings.maintenance_mode);
    setRequire2fa(settings.require_admin_2fa);
    setSessionTimeout(settings.session_timeout_minutes);
    setAllowSelfReg(Boolean(settings.system_config?.allow_self_registration ?? true));
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    setMessage(null);
    setError(null);

    const { error: err } = await supabase.rpc('admin_update_platform_settings', {
      p_platform_name: platformName.trim(),
      p_platform_logo_url: logoUrl.trim() || null,
      p_support_email: supportEmail.trim(),
      p_default_plan_code: defaultPlan,
      p_default_trial_days: Number(defaultTrialDays),
      p_notify_new_business: notifyNewBiz,
      p_notify_subscription_expiry: notifyExpiry,
      p_notify_payment_failed: notifyPaymentFailed,
      p_maintenance_mode: maintenanceMode,
      p_require_admin_2fa: require2fa,
      p_session_timeout_minutes: Number(sessionTimeout),
      p_system_config: {
        ...(settings?.system_config || {}),
        allow_self_registration: allowSelfReg,
      },
    });

    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    await refreshSettings();
    setMessage('Platform settings updated and recorded in audit logs.');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Platform Settings</h1>
        <p className="text-sm text-slate-400">
          Branding, default subscription rules, notifications, system configuration, and security policies
        </p>
      </div>

      {!isSuperAdmin && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-300">
          Read-only view: Only administrators with the Super Admin role can modify platform settings.
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Branding */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Branding &amp; Identity</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Platform Name</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Support Email</label>
              <input
                type="email"
                disabled={!isSuperAdmin}
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">Platform Logo URL</label>
              <input
                type="url"
                disabled={!isSuperAdmin}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        {/* Default Subscription Settings */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Default Subscription Settings</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Default Onboarding Plan</label>
              <select
                disabled={!isSuperAdmin}
                value={defaultPlan}
                onChange={(e) => setDefaultPlan(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Default Trial Days</label>
              <input
                type="number"
                min={0}
                max={365}
                disabled={!isSuperAdmin}
                value={defaultTrialDays}
                onChange={(e) => setDefaultTrialDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        {/* Notifications & System Config */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-3">
          <h2 className="text-base font-semibold text-white">Notifications &amp; System Configuration</h2>
          <label className="flex items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={notifyNewBiz}
              onChange={(e) => setNotifyNewBiz(e.target.checked)}
            />
            Notify admins on new business registration
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={notifyExpiry}
              onChange={(e) => setNotifyExpiry(e.target.checked)}
            />
            Notify admins on upcoming subscription expirations
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={notifyPaymentFailed}
              onChange={(e) => setNotifyPaymentFailed(e.target.checked)}
            />
            Notify admins on failed subscription payments
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={allowSelfReg}
              onChange={(e) => setAllowSelfReg(e.target.checked)}
            />
            Allow new tenant self-registration from mobile POS app
          </label>
          <label className="flex items-center gap-2.5 text-sm text-amber-300">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            Enable platform maintenance mode banner
          </label>
        </div>

        {/* Security Settings */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Security &amp; 2FA Policies</h2>
          <label className="flex items-center gap-2.5 text-sm text-slate-200">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={require2fa}
              onChange={(e) => setRequire2fa(e.target.checked)}
            />
            Require Two-Factor Authentication (2FA) for all platform administrators
          </label>
          <div className="max-w-xs">
            <label className="mb-1 block text-xs font-medium text-slate-300">Admin Idle Session Timeout (minutes)</label>
            <input
              type="number"
              min={5}
              max={1440}
              disabled={!isSuperAdmin}
              value={sessionTimeout}
              onChange={(e) => setSessionTimeout(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>
        </div>

        {isSuperAdmin && (
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Settings...' : 'Save Platform Settings'}
          </button>
        )}
      </form>
    </div>
  );
}
