import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../services/supabase';
import { acceptAdminInvite } from '../services/adminService';

export function AdminLoginForm() {
  const [searchParams] = useSearchParams();
  const inviteTokenFromUrl = searchParams.get('invite') || '';
  const inviteEmailFromUrl = searchParams.get('email') || '';

  const { signIn } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'forgot' | 'invite'>(
    inviteTokenFromUrl ? 'invite' : 'login'
  );
  const [email, setEmail] = useState(inviteEmailFromUrl);
  const [password, setPassword] = useState('');
  const [inviteToken, setInviteToken] = useState(inviteTokenFromUrl);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await signIn(email, password);
      showToast('Signed in to CBMerch Admin.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/admin`,
      });
      if (error) throw error;
      setInfoMsg('Password reset link sent if an account exists for that email.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (password.length < 10) {
      setErrorMsg('Password must be at least 10 characters long.');
      return;
    }
    setBusy(true);
    try {
      await acceptAdminInvite({ token: inviteToken, email, password });
      setInfoMsg('Administrator account activated. Sign in with your new password.');
      setPassword('');
      setMode('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111111] bg-halftone text-white flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#29231F] bg-[#161311] p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-xl font-bold text-white">
            CBMerch
          </Link>
          <Lock className="h-4 w-4 text-[#795B45]" aria-hidden="true" />
        </div>

        <h1 className="mt-6 font-display text-2xl font-bold text-white">
          {mode === 'login'
            ? 'Administrator Sign In'
            : mode === 'forgot'
              ? 'Reset Admin Password'
              : 'Accept Admin Invitation'}
        </h1>
        <p className="mt-1.5 text-xs text-[#E8DDCE]/70 leading-relaxed">
          {mode === 'login'
            ? 'Restricted to invited Chor Bazzar administrators and the site owner.'
            : mode === 'forgot'
              ? 'Enter your administrator email to receive a password reset link.'
              : 'Enter your invited email, invitation token, and choose a password (10+ characters).'}
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-800/60 bg-red-950/50 px-4 py-3 text-xs text-red-200"
          >
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div
            role="status"
            className="mt-5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-4 py-3 text-xs text-[#E8DDCE]"
          >
            {infoMsg}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#795B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors disabled:opacity-50 min-h-[44px]"
            >
              {busy ? 'Signing In...' : 'Sign In'}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs text-[#E8DDCE]/70">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setMode('forgot');
                }}
                className="hover:text-white underline underline-offset-4"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setMode('invite');
                }}
                className="hover:text-white underline underline-offset-4"
              >
                Have an invitation?
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Administrator Email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#795B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
            >
              {busy ? 'Sending...' : 'Send Reset Link'}
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setMode('login');
              }}
              className="w-full text-center text-xs text-[#E8DDCE]/75 hover:text-white pt-1"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === 'invite' && (
          <form onSubmit={handleAcceptInvite} className="mt-6 space-y-4">
            <div>
              <label htmlFor="inv-email" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Invited Email
              </label>
              <input
                id="inv-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="inv-token" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Invitation Token
              </label>
              <input
                id="inv-token"
                type="text"
                required
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="inv-pass" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Create Password (10+ characters)
              </label>
              <input
                id="inv-pass"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#795B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
            >
              {busy ? 'Activating...' : 'Activate Administrator Account'}
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setMode('login');
              }}
              className="w-full text-center text-xs text-[#E8DDCE]/75 hover:text-white pt-1"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>

      <div className="mt-6 text-center text-xs text-[#E8DDCE]/55">
        <Link to="/" className="hover:text-white transition-colors">
          Return to CBMerch Storefront
        </Link>
      </div>
    </div>
  );
}

export default function AdminLogin() {
  const { admin } = useAuth();
  if (admin) {
    return <Navigate to="/admin" replace />;
  }
  return <AdminLoginForm />;
}
