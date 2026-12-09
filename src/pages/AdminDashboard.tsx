import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Film, Layers, Megaphone, Home as HomeIcon, Image as ImageIcon, FileText, HardDrive } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { fetchAdminOverviewStats } from '../services/adminService';
import type { AdminOverviewStats } from '../types';

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const s = await fetchAdminOverviewStats();
        if (active) setStats(s);
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const statCards = stats
    ? [
        { label: 'Total Resources', value: stats.totalProducts },
        { label: 'Published Resources', value: stats.publishedProducts },
        { label: 'Free Twixtors', value: stats.freeTwixtors },
        { label: 'Premium Packs', value: stats.premiumResources },
        { label: 'Published Announcements', value: stats.publishedAnnouncements },
        { label: 'Total Announcements', value: stats.totalAnnouncements },
        { label: 'Administrators', value: stats.totalAdmins },
      ]
    : [];

  const quickModules = [
    {
      title: 'Manage Twixtors',
      desc: 'Upload banners, previews, and external cloud-storage download links for free Twixtors.',
      to: '/admin/twixtors',
      icon: Film,
    },
    {
      title: 'Manage Premium Resources',
      desc: 'Create and edit CCs, shake presets, effects, and packs with INR pricing.',
      to: '/admin/premium',
      icon: Layers,
    },
    {
      title: 'Manage Announcements',
      desc: 'Publish community announcements with optional banner imagery on the homepage.',
      to: '/admin/announcements',
      icon: Megaphone,
    },
    {
      title: 'Manage Homepage Content',
      desc: 'Edit hero heading, subtitle, buttons, banners, and section visibility.',
      to: '/admin/homepage',
      icon: HomeIcon,
    },
    {
      title: 'Manage Images & Banners',
      desc: 'Upload, assign, and remove hero, section, background, and preview imagery.',
      to: '/admin/media',
      icon: ImageIcon,
    },
    {
      title: 'Manage Website Text',
      desc: 'Edit navigation labels, About copy, Contact text, and footer copy.',
      to: '/admin/website-text',
      icon: FileText,
    },
    {
      title: 'Google Workspace',
      desc: 'Browse Google Drive assets, inspect Sheets tabs, and sync your CBMerch catalog.',
      to: '/admin/workspace',
      icon: HardDrive,
    },
  ];

  return (
    <AdminLayout title="Dashboard Overview" breadcrumb="Admin / Overview">
      {errorMsg && (
        <div className="mb-6 rounded-xl border border-red-800/60 bg-red-950/50 p-4 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 animate-pulse">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-[#29231F] bg-[#181513]" />
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {statCards.map((m) => (
              <div key={m.label} className="rounded-xl border border-[#29231F] bg-[#161311] p-4">
                <div className="text-[11px] text-[#E8DDCE]/65 leading-snug">{m.label}</div>
                <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          <section>
            <h2 className="font-display text-base font-semibold text-white mb-4">
              Content & Resource Workspaces
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {quickModules.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={mod.to}
                    to={mod.to}
                    className="group rounded-2xl border border-[#29231F] bg-[#161311] p-5 hover:border-[#795B45]/70 transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <Icon className="h-5 w-5 text-[#795B45]" aria-hidden="true" />
                      <h3 className="mt-3 font-display text-base font-semibold text-white">
                        {mod.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#E8DDCE]/75 leading-relaxed">
                        {mod.desc}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#E8DDCE] group-hover:text-white">
                      Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
