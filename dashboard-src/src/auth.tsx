import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { api, IS_DEMO } from './lib';
import type { Hospital } from './lib/types';

type AuthState =
  | { kind: 'loading' }
  | { kind: 'signed_out'; message?: string }
  | { kind: 'recovery' }
  | { kind: 'pending'; hospital: Hospital }
  | { kind: 'ready'; hospital: Hospital; email: string };

interface AuthCtx {
  state: AuthState;
  signInWithPassword(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  setNewPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  refresh(): Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => useContext(Ctx)!;

const NOT_HOSPITAL =
  'This login is for hospitals only. Patients should use the HospiJunction app.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ kind: 'loading' });

  const resolve = useCallback(async (session: Session | null) => {
    if (IS_DEMO) {
      const h = await api.getHospital();
      setState({ kind: 'ready', hospital: h!, email: 'reception@example.com' });
      return;
    }
    if (!session) {
      setState((s) => (s.kind === 'signed_out' ? s : { kind: 'signed_out' }));
      return;
    }
    if (new URLSearchParams(window.location.search).get('reset') === '1') {
      // Arrived from the "reset password" email link: ask for a new password first.
      setState({ kind: 'recovery' });
      return;
    }
    try {
      const hospital = await api.getHospital();
      if (!hospital) {
        // Signed in, but not a hospital (e.g. a patient's Google account).
        await supabase.auth.signOut({ scope: 'local' });
        setState({ kind: 'signed_out', message: NOT_HOSPITAL });
        return;
      }
      // Same rule as the app: both flags must be true.
      if (!hospital.is_verified || !hospital.is_active) {
        setState({ kind: 'pending', hospital });
        return;
      }
      setState({ kind: 'ready', hospital, email: session.user.email || '' });
    } catch (e) {
      setState({ kind: 'signed_out', message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    if (IS_DEMO) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setState({ kind: 'recovery' });
        return;
      }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        // Defer: supabase-js advises not to await other calls inside this callback.
        setTimeout(() => resolve(session), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [resolve]);

  const value: AuthCtx = {
    state,
    async signInWithPassword(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) {
        throw new Error(error.message === 'Invalid login credentials' ? 'Email or password is incorrect.' : error.message);
      }
    },
    async signInWithGoogle() {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/hospital-dashboard/` },
      });
      if (error) throw new Error(error.message);
    },
    async sendPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/hospital-dashboard/?reset=1`,
      });
      if (error) throw new Error(error.message);
    },
    async setNewPassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      window.history.replaceState(null, '', window.location.pathname);
      const { data } = await supabase.auth.getSession();
      await resolve(data.session);
    },
    async signOut() {
      await supabase.auth.signOut({ scope: 'local' });
      setState({ kind: 'signed_out' });
    },
    async refresh() {
      const { data } = await supabase.auth.getSession();
      await resolve(data.session);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
