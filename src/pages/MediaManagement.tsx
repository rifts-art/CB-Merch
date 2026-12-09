import React, { useEffect, useState } from 'react';
import { Check, Copy, HardDrive, Plus, Save, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { DrivePickerModal } from '../components/admin/DrivePickerModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FallbackImage } from '../components/ui/FallbackImage';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import {
  addMediaLibraryItem,
  deleteMediaLibraryItem,
  fetchAdminMediaLibrary,
  saveSiteContentMap,
} from '../services/adminService';
import { getPublicStorageUrl } from '../services/media';
import { isValidHttpsUrl } from '../utils/formatters';
import type { MediaLibraryItem } from '../types';

const SITE_SLOTS = [
  { key: 'hero_banner_path', label: 'Hero Banner', folder: 'hero' },
  { key: 'hero_bg_path', label: 'Hero Background', folder: 'backgrounds' },
  { key: 'twixtors_section_banner_path', label: 'Twixtors Section Banner', folder: 'sections' },
  { key: 'premium_section_banner_path', label: 'Premium Section Banner', folder: 'sections' },
  { key: 'about_banner_path', label: 'About Section Banner', folder: 'about' },
] as const;

export default function MediaManagement() {
  const { user } = useAuth();
  const { content, refreshSiteConfig } = useSite();
  const { showToast } = useToast();

  const [slotUrls, setSlotUrls] = useState<Record<string, string>>({});
  const [savingSlotKey, setSavingSlotKey] = useState<string | null>(null);

  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newType, setNewType] = useState<'image' | 'video'>('image');
  const [newFolder, setNewFolder] = useState('site-media');
  const [adding, setAdding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<MediaLibraryItem | null>(null);
  const [driveTarget, setDriveTarget] = useState<
    { kind: 'slot'; key: string; label: string } | { kind: 'library' } | null
  >(null);

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const slot of SITE_SLOTS) {
      initial[slot.key] = content[slot.key] || '';
    }
    setSlotUrls(initial);
  }, [content]);

  const loadLibrary = async () => {
    setLoading(true);
    try {
      const list = await fetchAdminMediaLibrary();
      setItems(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load media URLs.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLibrary();
  }, []);

  const handleSaveSlot = async (slotKey: string) => {
    if (!user) return;
    const val = (slotUrls[slotKey] || '').trim();
    if (val && !isValidHttpsUrl(val)) {
      showToast('Banner URL must start with https://', 'error');
      return;
    }
    setSavingSlotKey(slotKey);
    try {
      await saveSiteContentMap({ [slotKey]: val }, user.id, { [slotKey]: 'image' });
      await refreshSiteConfig();
      showToast('Banner updated on live site.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update banner.', 'error');
    } finally {
      setSavingSlotKey(null);
    }
  };

  const handleClearSlot = async (slotKey: string) => {
    if (!user) return;
    setSavingSlotKey(slotKey);
    try {
      await saveSiteContentMap({ [slotKey]: '' }, user.id, { [slotKey]: 'image' });
      setSlotUrls((prev) => ({ ...prev, [slotKey]: '' }));
      await refreshSiteConfig();
      showToast('Banner slot cleared.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear slot.', 'error');
    } finally {
      setSavingSlotKey(null);
    }
  };

  const handleAddMediaUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHttpsUrl(newUrl)) {
      showToast('Media URL must start with https://', 'error');
      return;
    }
    setAdding(true);
    try {
      await addMediaLibraryItem({
        label: newLabel.trim(),
        url: newUrl.trim(),
        media_type: newType,
        folder: newFolder,
      });
      setNewLabel('');
      setNewUrl('');
      await loadLibrary();
      showToast('Media URL saved to library.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save media URL.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleting) return;
    try {
      await deleteMediaLibraryItem(deleting.id);
      setItems((prev) => prev.filter((a) => a.id !== deleting.id));
      showToast('Media URL removed.', 'success');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove media URL.', 'error');
    }
  };

  return (
    <AdminLayout title="Manage Images & Banners" breadcrumb="Admin / Images & Banners">
      <div className="space-y-10">
        {/* Website Banner Slots */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Active Website Banners & Backgrounds
            </h2>
            <p className="mt-1 text-xs text-[#E8DDCE]/70">
              Assign or clear HTTPS image URLs for homepage banners and backgrounds. Saving updates
              the live storefront immediately.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {SITE_SLOTS.map((slot) => {
              const draftUrl = slotUrls[slot.key] ?? '';
              const previewUrl = isValidHttpsUrl(draftUrl)
                ? getPublicStorageUrl('site-media', draftUrl)
                : '';
              const isBusy = savingSlotKey === slot.key;

              return (
                <div
                  key={slot.key}
                  className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-white">{slot.label}</div>
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#29231F] bg-[#181513]">
                    <FallbackImage
                      src={previewUrl}
                      alt={slot.label}
                      placeholderLabel="Empty Slot"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <input
                    type="url"
                    value={draftUrl}
                    onChange={(e) =>
                      setSlotUrls((prev) => ({ ...prev, [slot.key]: e.target.value }))
                    }
                    placeholder="https://example.com/banner.jpg"
                    className="w-full rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 font-mono text-[11px] text-white focus:border-[#795B45] focus:outline-none min-h-[38px]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveSlot(slot.key)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3 py-1.5 text-xs text-[#E8DDCE] hover:bg-[#795B45] hover:text-white disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        {isBusy ? 'Saving...' : 'Save URL'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDriveTarget({ kind: 'slot', key: slot.key, label: slot.label })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#29231F] bg-[#181513] px-2.5 py-1.5 text-xs text-[#E8DDCE] hover:bg-[#29231F] hover:text-white"
                        title="Pick or upload from Google Drive"
                      >
                        <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                        Drive
                      </button>
                    </div>
                    {content[slot.key] && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleClearSlot(slot.key)}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved HTTPS Media Library */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Saved Media URL Library</h2>
            <p className="mt-1 text-xs text-[#E8DDCE]/70">
              Bookmark reusable HTTPS image and video URLs in your Google Sheet so admins can copy
              and paste them into products, banners, and announcements.
            </p>
          </div>

          <form
            onSubmit={handleAddMediaUrl}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-xl border border-[#29231F] bg-[#111111] p-4"
          >
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (e.g. Gojo Twixtor Banner)"
              className="md:col-span-3 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
            />
            <select
              aria-label="Media type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as 'image' | 'video')}
              className="md:col-span-2 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
            >
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
            <select
              aria-label="Media category"
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              className="md:col-span-2 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
            >
              <option value="site-media">Site Media</option>
              <option value="product-banners">Product Banners</option>
              <option value="product-previews">Product Previews</option>
            </select>
            <div className="md:col-span-3 flex gap-1.5">
              <input
                type="url"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com/asset.webp"
                className="flex-1 min-w-0 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
              />
              <button
                type="button"
                onClick={() => setDriveTarget({ kind: 'library' })}
                className="rounded-lg border border-[#29231F] bg-[#181513] px-2.5 py-2 text-xs text-[#E8DDCE] hover:bg-[#29231F] hover:text-white shrink-0 min-h-[40px]"
                title="Pick from Google Drive"
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <button
              type="submit"
              disabled={adding}
              className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#795B45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[40px]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {adding ? 'Saving...' : 'Add URL'}
            </button>
          </form>

          {loading ? (
            <div className="text-xs text-[#E8DDCE]/65 py-6">Loading saved media URLs...</div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-[#29231F] bg-[#111111] p-8 text-center text-xs text-[#E8DDCE]/65">
              No media URLs bookmarked yet. Paste an HTTPS image or video URL above to save it.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {items.map((item) => {
                const safeUrl = getPublicStorageUrl('site-media', item.url);
                const isVideo = item.media_type === 'video';
                const isCopied = copiedId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#29231F] bg-[#111111] overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#181513] overflow-hidden">
                      {isVideo ? (
                        <video src={safeUrl} className="h-full w-full object-cover" muted controls />
                      ) : (
                        <FallbackImage
                          src={safeUrl}
                          alt={item.label}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-white truncate">{item.label}</span>
                        <span className="font-mono text-[10px] uppercase text-[#E8DDCE]/60 shrink-0">
                          {item.media_type}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(item.url);
                            setCopiedId(item.id);
                            window.setTimeout(() => setCopiedId(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#29231F] bg-[#181513] px-2.5 py-1 text-[11px] text-[#E8DDCE] hover:text-white"
                        >
                          {isCopied ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {isCopied ? 'Copied' : 'Copy URL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(item)}
                          className="text-red-400 hover:text-red-300 p-1 shrink-0"
                          aria-label={`Delete ${item.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove Saved Media URL?"
        description={`Remove "${deleting?.label}" from the media library? Any product or banner still using this URL will remain unchanged until edited.`}
        confirmLabel="Remove"
        destructive
        onConfirm={handleDeleteAsset}
        onCancel={() => setDeleting(null)}
      />

      <DrivePickerModal
        open={Boolean(driveTarget)}
        mode={driveTarget?.kind === 'slot' ? 'image' : newType}
        title={
          driveTarget?.kind === 'slot'
            ? `Select ${driveTarget.label} from Google Drive`
            : 'Select Media Asset from Google Drive'
        }
        onSelect={(url, file) => {
          if (driveTarget?.kind === 'slot') {
            setSlotUrls((prev) => ({ ...prev, [driveTarget.key]: url }));
          } else if (driveTarget?.kind === 'library') {
            setNewUrl(url);
            if (!newLabel.trim()) setNewLabel(file.name);
            setNewType(file.mimeType.startsWith('video/') ? 'video' : 'image');
          }
          setDriveTarget(null);
        }}
        onClose={() => setDriveTarget(null)}
      />
    </AdminLayout>
  );
}
