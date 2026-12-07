import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { fetchAdminProfile } from '../services/adminService';
import type { AdminUser } from '../types';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  admin: AdminUser | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const resolveAdmin = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setAdmin(null);
      return;
    }
    try {
      const profile = await fetchAdminProfile(currentUser.id);
      setAdmin(profile);
    } catch {
      setAdmin(null);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await resolveAdmin(data.session?.user ?? null);
      if (mounted) setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      resolveAdmin(nextSession?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [resolveAdmin]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        throw new Error('Supabase credentials are not configured.');
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error(error.message);
      }
      const profile = data.user ? await fetchAdminProfile(data.user.id) : null;
      if (!profile) {
        await supabase.auth.signOut();
        throw new Error('Access denied: this account is not an authorized CBMerch administrator.');
      }
      setAdmin(profile);
    },
    []
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAdmin(null);
    setUser(null);
    setSession(null);
  }, []);

  const refreshAdmin = useCallback(async () => {
    await resolveAdmin(user);
  }, [resolveAdmin, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        admin,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signOut,
        refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
