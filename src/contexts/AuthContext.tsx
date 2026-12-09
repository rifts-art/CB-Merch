import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchAdminSession, loginAdmin, logoutAdmin } from '../services/adminService';
import type { AdminUser } from '../types';

export interface AuthUserSummary {
  id: string;
  email: string;
}

interface AuthContextValue {
  user: AuthUserSummary | null;
  admin: AdminUser | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshAdmin = useCallback(async () => {
    try {
      const session = await fetchAdminSession();
      setIsConfigured(session.configured);
      setAdmin(session.authenticated ? session.admin : null);
    } catch {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const signIn = useCallback(async (email: string, password: string) => {
    const profile = await loginAdmin(email, password);
    setIsConfigured(true);
    setAdmin(profile);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutAdmin();
    } finally {
      setAdmin(null);
    }
  }, []);

  const user: AuthUserSummary | null = admin ? { id: admin.id, email: admin.email } : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        loading,
        isConfigured,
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
