import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import { saveSiteContentMap } from '../services/adminService';

export default function WebsiteTextCms() {
  const { user } = useAuth();
  const { content, refreshSiteConfig } = useSite();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    nav_home_label: '',
    nav_twixtors_label: '',
    nav_premium_label: '',
    nav_contact_label: '',
    twixtors_page_heading: '',
    twixtors_page_description: '',
    premium_page_heading: '',
    premium_page_description: '',
    about_heading: '',
    about_paragraph_1: '',
    about_paragraph_2: '',
    contact_heading: '',
    contact_description: '',
    contact_promo_text: '',
    footer_description: '',
    footer_copyright: '',
    footer_note: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      nav_home_label: content.nav_home_label || '',
      nav_twixtors_label: content.nav_twixtors_label || '',
      nav_premium_label: content.nav_premium_label || '',
      nav_contact_label: content.nav_contact_label || '',
      twixtors_page_heading: content.twixtors_page_heading || '',
      twixtors_page_description: content.twixtors_page_description || '',
      premium_page_heading: content.premium_page_heading || '',
      premium_page_description: content.premium_page_description || '',
      about_heading: content.about_heading || '',
      about_paragraph_1: content.about_paragraph_1 || '',
      about_paragraph_2: content.about_paragraph_2 || '',
      contact_heading: content.contact_heading || '',
      contact_description: content.contact_description || '',
      contact_promo_text: content.contact_promo_text || '',
      footer_description: content.footer_description || '',
      footer_copyright: content.footer_copyright || '',
      footer_note: content.footer_note || '',
    });
  }, [content]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveSiteContentMap(form, user.id);
      await refreshSiteConfig();
      showToast('Website text saved and published.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save website text.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Manage Website Text" breadcrumb="Admin / Website Text">
      <form onSubmit={handleSave} className="space-y-8">
        {/* Navigation Labels */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Navigation Labels</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-[#E8DDCE] mb-1.5">Home Link</label>
              <input
                type="text"
                value={form.nav_home_label}
                onChange={(e) => setForm({ ...form, nav_home_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#E8DDCE] mb-1.5">Twixtors Link</label>
              <input
                type="text"
                value={form.nav_twixtors_label}
                onChange={(e) => setForm({ ...form, nav_twixtors_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#E8DDCE] mb-1.5">Premium Link</label>
              <input
                type="text"
                value={form.nav_premium_label}
                onChange={(e) => setForm({ ...form, nav_premium_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#E8DDCE] mb-1.5">Contact Link</label>
              <input
                type="text"
                value={form.nav_contact_label}
                onChange={(e) => setForm({ ...form, nav_contact_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </section>

        {/* Page Headers */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Twixtors & Premium Page Headers
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="block text-xs text-[#E8DDCE]">Twixtors Page Heading</label>
              <input
                type="text"
                value={form.twixtors_page_heading}
                onChange={(e) => setForm({ ...form, twixtors_page_heading: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">Twixtors Page Description</label>
              <textarea
                rows={2}
                value={form.twixtors_page_description}
                onChange={(e) => setForm({ ...form, twixtors_page_description: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-[#E8DDCE]">Premium Page Heading</label>
              <input
                type="text"
                value={form.premium_page_heading}
                onChange={(e) => setForm({ ...form, premium_page_heading: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">Premium Page Description</label>
              <textarea
                rows={2}
                value={form.premium_page_description}
                onChange={(e) => setForm({ ...form, premium_page_description: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </section>

        {/* About & Contact Sections */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            About & Contact Copy
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="block text-xs text-[#E8DDCE]">About Heading</label>
              <input
                type="text"
                value={form.about_heading}
                onChange={(e) => setForm({ ...form, about_heading: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">About Paragraph 1</label>
              <textarea
                rows={3}
                value={form.about_paragraph_1}
                onChange={(e) => setForm({ ...form, about_paragraph_1: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">About Paragraph 2</label>
              <textarea
                rows={3}
                value={form.about_paragraph_2}
                onChange={(e) => setForm({ ...form, about_paragraph_2: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-[#E8DDCE]">Contact Page Heading</label>
              <input
                type="text"
                value={form.contact_heading}
                onChange={(e) => setForm({ ...form, contact_heading: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">Contact Description</label>
              <textarea
                rows={3}
                value={form.contact_description}
                onChange={(e) => setForm({ ...form, contact_description: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs text-[#E8DDCE]">Contact Promotional Text</label>
              <textarea
                rows={3}
                value={form.contact_promo_text}
                onChange={(e) => setForm({ ...form, contact_promo_text: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </section>

        {/* Footer Text */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Footer Copy</h2>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#E8DDCE] mb-1">Footer Description</label>
              <input
                type="text"
                value={form.footer_description}
                onChange={(e) => setForm({ ...form, footer_description: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#E8DDCE] mb-1">Copyright Line</label>
                <input
                  type="text"
                  value={form.footer_copyright}
                  onChange={(e) => setForm({ ...form, footer_copyright: e.target.value })}
                  className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E8DDCE] mb-1">Footer Note</label>
                <input
                  type="text"
                  value={form.footer_note}
                  onChange={(e) => setForm({ ...form, footer_note: e.target.value })}
                  className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
        >
          {saving ? 'Saving Website Text...' : 'Save Website Text'}
        </button>
      </form>
    </AdminLayout>
  );
}
