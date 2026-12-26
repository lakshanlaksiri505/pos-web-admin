import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const {
    admin,
    authError,
    mfa,
    needsMfaChallenge,
    needsMfaEnrollment,
    signIn,
    signOut,
    refreshAuth,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [enrollQr, setEnrollQr] = useState<string | null>(null);
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enrollPromiseRef = useRef<Promise<{ id: string; qr: string; secret: string } | null> | null>(null);

  useEffect(() => {
    if (!needsMfaEnrollment || enrollFactorId) return;
    let active = true;

    if (!enrollPromiseRef.current) {
      enrollPromiseRef.current = (async () => {
        const { data: factorsData } = await supabase.auth.mfa.listFactors();
        const unverified = (factorsData?.all ?? []).filter(
          (f) => f.factor_type === 'totp' && f.status !== 'verified'
        );
        for (const factor of unverified) {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }

        const { data, error: err } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: `Platform Admin 2FA ${Date.now()}`,
        });

        if (err) {
          throw new Error(err.message);
        }
        if (!data) return null;
        return {
          id: data.id,
          qr: data.totp.qr_code,
          secret: data.totp.secret,
        };
      })();
    }

    enrollPromiseRef.current
      .then((res) => {
        if (!active || !res) return;
        setEnrollFactorId(res.id);
        setEnrollQr(res.qr);
        setEnrollSecret(res.secret);
      })
      .catch((err) => {
        if (!active) return;
        enrollPromiseRef.current = null;
        setError(err instanceof Error ? err.message : 'Failed to initialize 2FA');
      });

    return () => {
      active = false;
    };
  }, [needsMfaEnrollment, enrollFactorId]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await signIn(email.trim(), password);
    if (res.error) setError(res.error);
    setSubmitting(false);
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetFactorId = enrollFactorId || mfa.factorId;
    if (!targetFactorId) {
      setError('2FA setup is not ready yet. Please click Cancel and sign in again, or refresh the page.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId: targetFactorId,
        code: totpCode.trim(),
      });

      if (verifyErr) {
        setError(verifyErr.message);
        setSubmitting(false);
        return;
      }

      await supabase.auth.refreshSession();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : '2FA verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">POS Super Admin</h1>
            <p className="text-xs text-slate-400">Authorized Platform Administrators Only</p>
          </div>
        </div>

        {(error || authError) && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error || authError}</span>
          </div>
        )}

        {!admin ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@platform.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Sign In to Platform Console'}
            </button>
          </form>
        ) : (needsMfaEnrollment || needsMfaChallenge) ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs text-indigo-200">
              {needsMfaEnrollment
                ? 'Two-Factor Authentication (2FA) is required. Scan the QR code with your authenticator app and enter the 6-digit code.'
                : 'Enter the 6-digit verification code from your authenticator app.'}
            </div>

            {needsMfaEnrollment && enrollQr && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-800 bg-white p-4">
                <img src={enrollQr} alt="2FA QR Code" className="h-44 w-44" />
                {enrollSecret && (
                  <p className="text-[11px] font-mono text-slate-700 break-all text-center">
                    Secret: {enrollSecret}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">6-Digit TOTP Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-center font-mono text-lg tracking-widest text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={signOut}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || totpCode.length !== 6}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? 'Verifying...' : 'Verify 2FA'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
