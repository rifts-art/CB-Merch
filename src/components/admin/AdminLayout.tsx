import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Film,
  Layers,
  Megaphone,
  Home as HomeIcon,
  Image as ImageIcon,
  FileText,
  Shield,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Terminal,
  HardDrive,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AdminLoginForm } from '../../pages/AdminLogin';
import { GoogleWorkspacePanel } from './GoogleWorkspacePanel';

interface AdminLayoutProps {
  title: string;
  breadcrumb: string;
  children: React.ReactNode;
}

export function AdminLayout({ title, breadcrumb, children }: AdminLayoutProps) {
  const { admin, loading, isConfigured, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showWorkspaceSetup, setShowWorkspaceSetup] = useState(false);

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-4xl rounded-2xl border border-[#795B45]/40 bg-[#161311] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <Link to="/" className="font-display text-xl font-bold text-white">
              CBMerch Admin Setup
            </Link>
            <Terminal className="h-5 w-5 text-[#795B45]" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#E8DDCE]/80 leading-relaxed">
            Google Sheets database credentials are not configured in server environment variables
            yet. Add these server-only variables in Netlify Site Configuration (or local{' '}
            <code className="font-mono text-white">.env</code>) to enable the Admin Dashboard:
          </p>
          <pre className="overflow-x-auto rounded-xl border border-[#29231F] bg-[#111111] p-4 font-mono text-xs text-[#E8DDCE] leading-relaxed">
{`GOOGLE_SHEET_ID="your-google-spreadsheet-id"
GOOGLE_SERVICE_ACCOUNT_EMAIL="service-account@project.iam.gserviceaccount.com"
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"
ADMIN_SESSION_SECRET="generate-a-long-random-secret"
OWNER_EMAIL="owner@yourdomain.com"
OWNER_PASSWORD="choose-a-strong-owner-password"`}
          </pre>
          <p className="text-xs text-[#E8DDCE]/65 leading-relaxed">
            Share your Google Sheet with the Service Account email as an Editor. Required worksheet
            tabs (<code className="font-mono text-[#E8DDCE]">products</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">announcements</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">site_content</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">site_settings</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">admins</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">admin_invitations</code>,{' '}
            <code className="font-mono text-[#E8DDCE]">media_library</code>) are created automatically
            on first access.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowWorkspaceSetup((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#795B45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C6B52] transition-colors"
            >
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              {showWorkspaceSetup
                ? 'Hide Google Drive & Sheets Tools'
                : 'Connect Google Drive & Sheets'}
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-lg border border-[#29231F] bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F]"
            >
              Return to Storefront
            </Link>
          </div>

          {showWorkspaceSetup && (
            <div className="pt-5 border-t border-[#29231F]">
              <GoogleWorkspacePanel setupOnly />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111111] text-[#E8DDCE] flex items-center justify-center">
        <div className="text-sm font-medium">Verifying administrator session...</div>
      </div>
    );
  }

  if (!admin) {
    return <AdminLoginForm />;
  }

  const navItems = [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Manage Twixtors', to: '/admin/twixtors', icon: Film, end: false },
    { label: 'Manage Premium', to: '/admin/premium', icon: Layers, end: false },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone, end: false },
    { label: 'Homepage Content', to: '/admin/homepage', icon: HomeIcon, end: false },
    { label: 'Images & Banners', to: '/admin/media', icon: ImageIcon, end: false },
    { label: 'Website Text', to: '/admin/website-text', icon: FileText, end: false },
    { label: 'Google Workspace', to: '/admin/workspace', icon: HardDrive, end: false },
    ...(admin.role === 'OWNER'
      ? [
          { label: 'Admin Management', to: '/admin/team', icon: Shield, end: false },
          { label: 'Website Settings', to: '/admin/settings', icon: Settings, end: false },
        ]
      : []),
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#151210] border-r border-[#29231F] p-5 overflow-y-auto">
      <div>
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-lg font-bold text-white">
            CBMerch
          </Link>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#E8DDCE]/65">
            {admin.role}
          </span>
        </div>

        <nav className="mt-7 space-y-1" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[42px] ${
                    isActive
                      ? 'bg-[#795B45] text-white'
                      : 'text-[#E8DDCE]/75 hover:bg-[#29231F] hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-6 mt-6 border-t border-[#29231F] space-y-3">
        <div className="px-1">
          <div className="text-[11px] text-[#E8DDCE]/50">Signed in as</div>
          <div className="text-xs font-medium text-white truncate">{admin.email}</div>
        </div>
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] transition-colors min-h-[38px]"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          View Website
        </Link>
        <button
          type="button"
          onClick={() => signOut()}
          className="flex w-full items-center gap-2 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/40 transition-colors min-h-[38px]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#111111] text-white flex">
      <aside className="hidden lg:block w-64 shrink-0">{SidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/70"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#29231F] bg-[#111111]/95 backdrop-blur-md px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="lg:hidden rounded-lg border border-[#29231F] p-2 text-[#E8DDCE] min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Toggle admin menu"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-[#E8DDCE]/55 truncate">{breadcrumb}</div>
              <h1 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                {title}
              </h1>
            </div>
          </div>

          <Link
            to="/"
            className="rounded-lg border border-[#29231F] bg-[#181513] px-3.5 py-2 text-xs font-medium text-[#E8DDCE] hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[38px] inline-flex items-center gap-1.5"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Live Site
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
