import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { FallbackImage } from '../components/ui/FallbackImage';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import { saveSiteContentMap } from '../services/adminService';
import { getPublicStorageUrl } from '../services/media';
import { isValidHttpsUrl } from '../utils/formatters';
import type { ContentType } from '../types';

export default function HomepageCms() {
  const { user } = useAuth();
  const { content, refreshSiteConfig } = useSite();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    hero_kicker: '',
    hero_heading: '',
    hero_subtitle: '',
    hero_description: '',
    hero_banner_path: '',
    hero_bg_path: '',
    hero_primary_btn_label: '',
    hero_primary_btn_dest: '',
    hero_secondary_btn_label: '',
    hero_secondary_btn_dest: '',
    show_announcements_section: 'true',
    announcements_heading: '',
    announcements_description: '',
    show_featured_twixtors: 'true',
    featured_twixtors_heading: '',
    featured_twixtors_description: '',
    twixtors_section_banner_path: '',
    show_featured_premium: 'true',
    featured_premium_heading: '',
    featured_premium_description: '',
    premium_section_banner_path: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      hero_kicker: content.hero_kicker || '',
      hero_heading: content.hero_heading || '',
      hero_subtitle: content.hero_subtitle || '',
      hero_description: content.hero_description || '',
      hero_banner_path: content.hero_banner_path || '',
      hero_bg_path: content.hero_bg_path || '',
      hero_primary_btn_label: content.hero_primary_btn_label || '',
      hero_primary_btn_dest: content.hero_primary_btn_dest || '',
      hero_secondary_btn_label: content.hero_secondary_btn_label || '',
      hero_secondary_btn_dest: content.hero_secondary_btn_dest || '',
      show_announcements_section: content.show_announcements_section || 'true',
      announcements_heading: content.announcements_heading || '',
      announcements_description: content.announcements_description || '',
      show_featured_twixtors: content.show_featured_twixtors || 'true',
      featured_twixtors_heading: content.featured_twixtors_heading || '',
      featured_twixtors_description: content.featured_twixtors_description || '',
      twixtors_section_banner_path: content.twixtors_section_banner_path || '',
      show_featured_premium: content.show_featured_premium || 'true',
      featured_premium_heading: content.featured_premium_heading || '',
      featured_premium_description: content.featured_premium_description || '',
      premium_section_banner_path: content.premium_section_banner_path || '',
    });
  }, [content]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const imageKeys = [
      'hero_banner_path',
      'hero_bg_path',
      'twixtors_section_banner_path',
      'premium_section_banner_path',
    ] as const;

    for (const key of imageKeys) {
      const val = form[key].trim();
      if (val && !isValidHttpsUrl(val)) {
        showToast('All banner and background image URLs must start with https://', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const typeMap: Record<string, ContentType> = {
        hero_banner_path: 'image',
        hero_bg_path: 'image',
        hero_primary_btn_dest: 'url',
        hero_secondary_btn_dest: 'url',
        show_announcements_section: 'boolean',
        show_featured_twixtors: 'boolean',
        show_featured_premium: 'boolean',
        twixtors_section_banner_path: 'image',
        premium_section_banner_path: 'image',
      };
      await saveSiteContentMap(form, user.id, typeMap);
      await refreshSiteConfig();
      showToast('Homepage content published.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save homepage content.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Manage Homepage Content" breadcrumb="Admin / Homepage Content">
      <form onSubmit={handleSave} className="space-y-8">
        {/* Hero Section CMS */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-white">Hero Section</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Hero Eyebrow / Kicker
              </label>
              <input
                type="text"
                value={form.hero_kicker}
                onChange={(e) => setForm({ ...form, hero_kicker: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Main Heading
              </label>
              <input
                type="text"
                value={form.hero_heading}
                onChange={(e) => setForm({ ...form, hero_heading: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">Subtitle</label>
            <input
              type="text"
              value={form.hero_subtitle}
              onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })}
              className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
              Hero Description
            </label>
            <textarea
              rows={3}
              value={form.hero_description}
              onChange={(e) => setForm({ ...form, hero_description: e.target.value })}
              className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Primary Button Label
              </label>
              <input
                type="text"
                value={form.hero_primary_btn_label}
                onChange={(e) => setForm({ ...form, hero_primary_btn_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Primary Button Destination
              </label>
              <input
                type="text"
                value={form.hero_primary_btn_dest}
                onChange={(e) => setForm({ ...form, hero_primary_btn_dest: e.target.value })}
                placeholder="/twixtors"
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Secondary Button Label
              </label>
              <input
                type="text"
                value={form.hero_secondary_btn_label}
                onChange={(e) => setForm({ ...form, hero_secondary_btn_label: e.target.value })}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Secondary Button Destination
              </label>
              <input
                type="text"
                value={form.hero_secondary_btn_dest}
                onChange={(e) => setForm({ ...form, hero_secondary_btn_dest: e.target.value })}
                placeholder="/premium"
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Hero Banner */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#E8DDCE]">Hero Banner Image (HTTPS URL)</div>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#29231F] bg-[#111111]">
                <FallbackImage
                  src={getPublicStorageUrl('site-media', form.hero_banner_path)}
                  alt="Hero banner preview"
                  placeholderLabel="No Hero Banner Set"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={form.hero_banner_path}
                  onChange={(e) => setForm({ ...form, hero_banner_path: e.target.value })}
                  placeholder="https://example.com/hero-banner.jpg"
                  className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                />
                {form.hero_banner_path && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hero_banner_path: '' })}
                    className="text-xs text-red-400 hover:text-red-300 shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Hero Background Image */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#E8DDCE]">Hero Background Image (HTTPS URL)</div>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#29231F] bg-[#111111]">
                <FallbackImage
                  src={getPublicStorageUrl('site-media', form.hero_bg_path)}
                  alt="Hero background preview"
                  placeholderLabel="No Background Image"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={form.hero_bg_path}
                  onChange={(e) => setForm({ ...form, hero_bg_path: e.target.value })}
                  placeholder="https://example.com/hero-background.jpg"
                  className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                />
                {form.hero_bg_path && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hero_bg_path: '' })}
                    className="text-xs text-red-400 hover:text-red-300 shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Featured Sections & Banners */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-6">
          <h2 className="font-display text-lg font-semibold text-white">
            Featured Sections & Banners
          </h2>

          {/* Announcements Section */}
          <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Announcements Section</span>
              <label className="inline-flex items-center gap-2 text-xs text-[#E8DDCE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.show_announcements_section !== 'false'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      show_announcements_section: e.target.checked ? 'true' : 'false',
                    })
                  }
                  className="h-4 w-4 accent-[#795B45]"
                />
                Visible on Homepage
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={form.announcements_heading}
                onChange={(e) => setForm({ ...form, announcements_heading: e.target.value })}
                placeholder="Announcements Heading"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={form.announcements_description}
                onChange={(e) => setForm({ ...form, announcements_description: e.target.value })}
                placeholder="Announcements Subtitle"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Twixtors Section */}
          <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Twixtors Featured Section</span>
              <label className="inline-flex items-center gap-2 text-xs text-[#E8DDCE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.show_featured_twixtors !== 'false'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      show_featured_twixtors: e.target.checked ? 'true' : 'false',
                    })
                  }
                  className="h-4 w-4 accent-[#795B45]"
                />
                Visible on Homepage
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={form.featured_twixtors_heading}
                onChange={(e) => setForm({ ...form, featured_twixtors_heading: e.target.value })}
                placeholder="Section Heading"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={form.featured_twixtors_description}
                onChange={(e) =>
                  setForm({ ...form, featured_twixtors_description: e.target.value })
                }
                placeholder="Section Description"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                value={form.twixtors_section_banner_path}
                onChange={(e) =>
                  setForm({ ...form, twixtors_section_banner_path: e.target.value })
                }
                placeholder="Twixtors Gateway Banner HTTPS URL (https://...)"
                className="flex-1 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 font-mono text-xs text-white"
              />
              {form.twixtors_section_banner_path && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, twixtors_section_banner_path: '' })}
                  className="text-xs text-red-400 shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Premium Section */}
          <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Premium Featured Section</span>
              <label className="inline-flex items-center gap-2 text-xs text-[#E8DDCE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.show_featured_premium !== 'false'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      show_featured_premium: e.target.checked ? 'true' : 'false',
                    })
                  }
                  className="h-4 w-4 accent-[#795B45]"
                />
                Visible on Homepage
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={form.featured_premium_heading}
                onChange={(e) => setForm({ ...form, featured_premium_heading: e.target.value })}
                placeholder="Section Heading"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={form.featured_premium_description}
                onChange={(e) =>
                  setForm({ ...form, featured_premium_description: e.target.value })
                }
                placeholder="Section Description"
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                value={form.premium_section_banner_path}
                onChange={(e) =>
                  setForm({ ...form, premium_section_banner_path: e.target.value })
                }
                placeholder="Premium Gateway Banner HTTPS URL (https://...)"
                className="flex-1 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 font-mono text-xs text-white"
              />
              {form.premium_section_banner_path && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, premium_section_banner_path: '' })}
                  className="text-xs text-red-400 shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
        >
          {saving ? 'Publishing Changes...' : 'Save Homepage Content'}
        </button>
      </form>
    </AdminLayout>
  );
}
