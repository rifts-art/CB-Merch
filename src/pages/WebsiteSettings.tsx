import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import { updateSiteSettings } from '../services/adminService';

export default function WebsiteSettings() {
  const { admin } = useAuth();
  const { settings, refreshSiteConfig } = useSite();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    site_title: '',
    site_tagline: '',
    contact_destination_url: '',
    contact_button_label: '',
    contact_discord_handle: '',
    contact_email: '',
    support_hours: '',
    maintenance_message: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      site_title: settings.site_title || 'CBMerch',
      site_tagline: settings.site_tagline || '',
      contact_destination_url: settings.contact_destination_url || '',
      contact_button_label: settings.contact_button_label || 'Contact Admin',
      contact_discord_handle: settings.contact_discord_handle || '',
      contact_email: settings.contact_email || '',
      support_hours: settings.support_hours || '',
      maintenance_message: settings.maintenance_message || '',
    });
  }, [settings]);

  if (admin?.role !== 'OWNER') {
    return (
      <AdminLayout title="Website Settings" breadcrumb="Admin / Restricted">
        <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-8 text-center max-w-lg mx-auto">
          <h2 className="font-display text-lg font-semibold text-white">Owner Role Required</h2>
          <p className="mt-2 text-sm text-[#E8DDCE]/75">
            Only the website owner can modify global website and contact destination settings.
          </p>
        </div>
      </AdminLayout>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSiteSettings(form);
      await refreshSiteConfig();
      showToast('Website settings updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Website Settings" breadcrumb="Admin / Website Settings">
      <form onSubmit={handleSave} className="space-y-8 max-w-3xl">
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Brand Identity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">Site Title</label>
              <input
                type="text"
                required
                value={form.site_title}
                onChange={(e) => setForm({ ...form, site_title: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">Tagline</label>
              <input
                type="text"
                value={form.site_tagline}
                onChange={(e) => setForm({ ...form, site_tagline: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Premium Purchase Contact Destination
            </h2>
            <p className="mt-1 text-xs text-[#E8DDCE]/70">
              When visitors click "Contact Admin" on any premium resource or the Contact page, this
              destination opens (Discord server invite, Discord user link, or mailto link).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Contact Destination URL (https://discord.gg/... or mailto:...)
              </label>
              <input
                type="text"
                value={form.contact_destination_url}
                onChange={(e) => setForm({ ...form, contact_destination_url: e.target.value })}
                placeholder="https://discord.gg/your-invite"
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-sm text-white min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Contact Button Label
              </label>
              <input
                type="text"
                value={form.contact_button_label}
                onChange={(e) => setForm({ ...form, contact_button_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Discord Handle / Server Display
              </label>
              <input
                type="text"
                value={form.contact_discord_handle}
                onChange={(e) => setForm({ ...form, contact_discord_handle: e.target.value })}
                placeholder="discord.gg/chorbazzar"
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Contact Email Display
              </label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Availability / Support Hours
              </label>
              <input
                type="text"
                value={form.support_hours}
                onChange={(e) => setForm({ ...form, support_hours: e.target.value })}
                placeholder="Daily, 10:00 AM – 10:00 PM IST"
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white min-h-[44px]"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Unavailable Content Fallback Message
          </h2>
          <textarea
            rows={2}
            value={form.maintenance_message}
            onChange={(e) => setForm({ ...form, maintenance_message: e.target.value })}
            className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white"
          />
        </section>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
        >
          {saving ? 'Saving Settings...' : 'Save Website Settings'}
        </button>
      </form>
    </AdminLayout>
  );
}
