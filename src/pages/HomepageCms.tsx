import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { FallbackImage } from '../components/ui/FallbackImage';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import { saveSiteContentMap, uploadStorageAsset } from '../services/adminService';
import { getPublicStorageUrl } from '../services/supabase';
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
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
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

  const handleImageUpload = async (
    key: 'hero_banner_path' | 'hero_bg_path' | 'twixtors_section_banner_path' | 'premium_section_banner_path',
    folder: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKey(key);
    try {
      const path = await uploadStorageAsset('site-media', file, folder);
      setForm((prev) => ({ ...prev, [key]: path }));
      showToast('Image uploaded. Click Save Homepage Content to publish.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingKey(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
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
              <div className="text-xs font-medium text-[#E8DDCE]">Hero Banner Image</div>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#29231F] bg-[#111111]">
                <FallbackImage
                  src={getPublicStorageUrl('site-media', form.hero_banner_path)}
                  alt="Hero banner preview"
                  placeholderLabel="No Hero Banner Uploaded"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3.5 py-2 text-xs text-[#E8DDCE] hover:bg-[#795B45] hover:text-white">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingKey === 'hero_banner_path' ? 'Uploading...' : 'Upload / Replace'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageUpload('hero_banner_path', 'hero', e)}
                    className="sr-only"
                  />
                </label>
                {form.hero_banner_path && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hero_banner_path: '' })}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Hero Background Image */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#E8DDCE]">Hero Background Image</div>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#29231F] bg-[#111111]">
                <FallbackImage
                  src={getPublicStorageUrl('site-media', form.hero_bg_path)}
                  alt="Hero background preview"
                  placeholderLabel="No Background Image"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3.5 py-2 text-xs text-[#E8DDCE] hover:bg-[#795B45] hover:text-white">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingKey === 'hero_bg_path' ? 'Uploading...' : 'Upload / Replace'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageUpload('hero_bg_path', 'backgrounds', e)}
                    className="sr-only"
                  />
                </label>
                {form.hero_bg_path && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hero_bg_path: '' })}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Remove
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
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-[#E8DDCE] hover:border-[#795B45]">
                <Upload className="h-3.5 w-3.5" />
                {form.twixtors_section_banner_path
                  ? 'Replace Twixtors Gateway Banner'
                  : 'Upload Twixtors Gateway Banner'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) =>
                    handleImageUpload('twixtors_section_banner_path', 'sections', e)
                  }
                  className="sr-only"
                />
              </label>
              {form.twixtors_section_banner_path && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, twixtors_section_banner_path: '' })}
                  className="text-xs text-red-400"
                >
                  Remove Banner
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
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-[#E8DDCE] hover:border-[#795B45]">
                <Upload className="h-3.5 w-3.5" />
                {form.premium_section_banner_path
                  ? 'Replace Premium Gateway Banner'
                  : 'Upload Premium Gateway Banner'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) =>
                    handleImageUpload('premium_section_banner_path', 'sections', e)
                  }
                  className="sr-only"
                />
              </label>
              {form.premium_section_banner_path && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, premium_section_banner_path: '' })}
                  className="text-xs text-red-400"
                >
                  Remove Banner
                </button>
              )}
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving || Boolean(uploadingKey)}
          className="rounded-lg bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
        >
          {saving ? 'Publishing Changes...' : 'Save Homepage Content'}
        </button>
      </form>
    </AdminLayout>
  );
}
