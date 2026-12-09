import { LogOut, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';

interface GoogleSignInButtonProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Official-styled "Sign in with Google" button per Google Identity branding guidelines.
 */
export function GoogleSignInButton({
  onClick,
  disabled = false,
  label = 'Sign in with Google',
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="gsi-material-button inline-flex items-center justify-center rounded-md border border-[#747775] bg-white px-4 py-2.5 text-[#1f1f1f] font-medium text-sm shadow-sm transition-all hover:bg-[#f8f9fa] hover:shadow active:bg-[#eeeeee] disabled:opacity-60 disabled:cursor-not-allowed min-h-[42px]"
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper flex items-center gap-3">
        <div className="gsi-material-button-icon h-[18px] w-[18px] shrink-0">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents font-sans text-sm font-medium tracking-[0.01em] text-[#1f1f1f]">
          {label}
        </span>
      </div>
    </button>
  );
}

interface WorkspaceConnectionBarProps {
  user: User | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  onLogin: () => void;
  onLogout: () => void;
}

export function WorkspaceConnectionBar({
  user,
  needsAuth,
  isLoggingIn,
  onLogin,
  onLogout,
}: WorkspaceConnectionBarProps) {
  if (needsAuth || !user) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#795B45]/40 bg-[#181513] p-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-white">
            Connect Google Drive &amp; Google Sheets
          </div>
          <p className="text-xs text-[#E8DDCE]/75 leading-relaxed">
            {user
              ? `Signed in as ${user.email}, refresh your Google session to access Drive & Sheets.`
              : 'Sign in with Google to browse Drive files, upload banners, and manage Google Sheets directly.'}
          </p>
        </div>
        <GoogleSignInButton
          onClick={onLogin}
          disabled={isLoggingIn}
          label={isLoggingIn ? 'Connecting...' : user ? 'Reconnect Google' : 'Sign in with Google'}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/40 bg-emerald-950/20 px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName || user.email || 'Google account'}
            className="h-8 w-8 rounded-full border border-[#29231F] object-cover shrink-0"
          />
        ) : (
          <div className="h-8 w-8 rounded-full bg-[#795B45] text-xs font-bold text-white flex items-center justify-center shrink-0">
            {(user.email || 'G')[0].toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {user.displayName || 'Google Account Connected'}
          </div>
          <div className="text-[11px] text-emerald-300/90 truncate">{user.email}</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onLogin}
          disabled={isLoggingIn}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-1.5 text-xs text-[#E8DDCE] hover:bg-[#29231F] hover:text-white transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Switch Account
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/40 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Disconnect
        </button>
      </div>
    </div>
  );
}
