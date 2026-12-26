import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { PlatformAdmin, PlatformSettings } from '../types/platform';

interface MfaState {
  currentLevel: 'aal1' | 'aal2' | null;
  nextLevel: 'aal1' | 'aal2' | null;
  hasVerifiedTotp: boolean;
  factorId: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  admin: PlatformAdmin | null;
  settings: PlatformSettings | null;
  mfa: MfaState;
  loading: boolean;
  authError: string | null;
  needsMfaChallenge: boolean;
  needsMfaEnrollment: boolean;
  refreshAuth: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<PlatformAdmin | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [mfa, setMfa] = useState<MfaState>({
    currentLevel: null,
    nextLevel: null,
    hasVerifiedTotp: false,
    factorId: null,
  });
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshSettings = useCallback(async () => {
    const { data } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (data) {
      setSettings(data as PlatformSettings);
    }
  }, []);

  const hydrateAdminState = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user) {
      setAdmin(null);
      setSettings(null);
      setMfa({ currentLevel: null, nextLevel: null, hasVerifiedTotp: false, factorId: null });
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError(null);

    try {
      const { data: adminRow, error: adminErr } = await supabase
        .from('platform_admins')
        .select('*')
        .eq('user_id', activeSession.user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (adminErr || !adminRow) {
        setAdmin(null);
        setAuthError(
          'Access denied: Your account is not authorized as a Platform Administrator. Business owners and staff cannot access this console.'
        );
        await supabase.auth.signOut();
        setSession(null);
        setUser(null);
        setLoading(false);
        return;
      }

      setAdmin(adminRow as PlatformAdmin);

      // Check MFA Assurance Level & Enrolled TOTP Factors
      const [{ data: aalData }, { data: factorsData }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      const verifiedFactor = factorsData?.totp?.find((f) => f.status === 'verified') ?? null;

      setMfa({
        currentLevel: (aalData?.currentLevel as 'aal1' | 'aal2' | null) ?? null,
        nextLevel: (aalData?.nextLevel as 'aal1' | 'aal2' | null) ?? null,
        hasVerifiedTotp: Boolean(verifiedFactor),
        factorId: verifiedFactor?.id ?? null,
      });

      await refreshSettings();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to verify platform administrator session');
    } finally {
      setLoading(false);
    }
  }, [refreshSettings]);

  const refreshAuth = useCallback(async () => {
    const { data: { session: current } } = await supabase.auth.getSession();
    setSession(current);
    setUser(current?.user ?? null);
    await hydrateAdminState(current);
  }, [hydrateAdminState]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session: initial } }) => {
      if (!mounted) return;
      setSession(initial);
      setUser(initial?.user ?? null);
      hydrateAdminState(initial);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      hydrateAdminState(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateAdminState]);

  // Idle session timeout enforcement
  useEffect(() => {
    if (!admin || !settings?.session_timeout_minutes) return;
    const timeoutMs = settings.session_timeout_minutes * 60 * 1000;
    let timer: number;

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        supabase.auth.signOut();
      }, timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();

    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [admin, settings?.session_timeout_minutes]);

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: error.message };
    }
    // Record login audit via protected RPC (will succeed only if user is in platform_admins)
    await supabase.rpc('admin_record_login');
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setAdmin(null);
    setSession(null);
    setUser(null);
  };

  const mfaRequired = Boolean(admin?.mfa_enforced || settings?.require_admin_2fa);
  const needsMfaEnrollment = Boolean(admin && mfaRequired && !mfa.hasVerifiedTotp);
  const needsMfaChallenge = Boolean(admin && mfa.hasVerifiedTotp && mfa.currentLevel !== 'aal2');

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        admin,
        settings,
        mfa,
        loading,
        authError,
        needsMfaChallenge,
        needsMfaEnrollment,
        refreshAuth,
        signIn,
        signOut,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
