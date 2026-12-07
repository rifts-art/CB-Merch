import React, { useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FallbackImage } from '../components/ui/FallbackImage';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import {
  deleteStorageAsset,
  listBucketAssets,
  saveSiteContentMap,
  uploadStorageAsset,
} from '../services/adminService';
import { getPublicStorageUrl } from '../services/supabase';
import type { StorageObjectItem } from '../types';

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

  const [bucket, setBucket] = useState<'site-media' | 'product-banners' | 'product-previews'>(
    'site-media'
  );
  const [assets, setAssets] = useState<StorageObjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<StorageObjectItem | null>(null);

  const loadAssets = async (targetBucket = bucket) => {
    setLoading(true);
    try {
      const list = await listBucketAssets(targetBucket);
      setAssets(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to list media.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets(bucket);
  }, [bucket]);

  const handleUploadSlot = async (
    slotKey: string,
    folder: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const path = await uploadStorageAsset('site-media', file, folder);
      await saveSiteContentMap({ [slotKey]: path }, user.id, { [slotKey]: 'image' });
      await refreshSiteConfig();
      await loadAssets('site-media');
      showToast('Banner updated on live site.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleClearSlot = async (slotKey: string) => {
    if (!user) return;
    try {
      await saveSiteContentMap({ [slotKey]: '' }, user.id, { [slotKey]: 'image' });
      await refreshSiteConfig();
      showToast('Banner slot cleared.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear slot.', 'error');
    }
  };

  const handleUploadToBucket = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const folder =
        bucket === 'product-banners'
          ? 'banners'
          : bucket === 'product-previews'
            ? file.type.startsWith('video/')
              ? 'videos'
              : 'images'
            : 'hero';
      await uploadStorageAsset(bucket, file, folder);
      await loadAssets(bucket);
      showToast('Asset uploaded to storage.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleting) return;
    try {
      await deleteStorageAsset(deleting.bucket, deleting.fullPath);
      setAssets((prev) => prev.filter((a) => a.fullPath !== deleting.fullPath));
      showToast('Storage file deleted.', 'success');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete file.', 'error');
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
              Upload, replace, or remove images directly. Changes update the live site immediately.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {SITE_SLOTS.map((slot) => {
              const currentPath = content[slot.key] || '';
              const url = getPublicStorageUrl('site-media', currentPath);
              return (
                <div
                  key={slot.key}
                  className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-white">{slot.label}</div>
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#29231F] bg-[#181513]">
                    <FallbackImage
                      src={url}
                      alt={slot.label}
                      placeholderLabel="Empty Slot"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3 py-1.5 text-xs text-[#E8DDCE] hover:bg-[#795B45] hover:text-white">
                      <Upload className="h-3.5 w-3.5" />
                      {currentPath ? 'Replace' : 'Upload'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={(e) => handleUploadSlot(slot.key, slot.folder, e)}
                        className="sr-only"
                      />
                    </label>
                    {currentPath && (
                      <button
                        type="button"
                        onClick={() => handleClearSlot(slot.key)}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Storage Bucket Explorer */}
        <section className="rounded-2xl border border-[#29231F] bg-[#161311] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['site-media', 'product-banners', 'product-previews'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBucket(b)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium min-h-[38px] ${
                    bucket === b
                      ? 'bg-[#795B45] text-white'
                      : 'border border-[#29231F] bg-[#111111] text-[#E8DDCE]/75 hover:text-white'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#795B45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] min-h-[38px]">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Upload Asset'}
              <input
                type="file"
                accept={
                  bucket === 'product-previews'
                    ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm'
                    : 'image/jpeg,image/png,image/webp'
                }
                disabled={uploading}
                onChange={handleUploadToBucket}
                className="sr-only"
              />
            </label>
          </div>

          {loading ? (
            <div className="text-xs text-[#E8DDCE]/65 py-6">Loading storage objects...</div>
          ) : assets.length === 0 ? (
            <div className="rounded-xl border border-[#29231F] bg-[#111111] p-8 text-center text-xs text-[#E8DDCE]/65">
              No files uploaded in <code className="font-mono text-white">{bucket}</code> yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {assets.map((item) => {
                const publicUrl = getPublicStorageUrl(item.bucket, item.fullPath);
                const isVideo = item.name.endsWith('.mp4') || item.name.endsWith('.webm');
                return (
                  <div
                    key={item.fullPath}
                    className="rounded-xl border border-[#29231F] bg-[#111111] overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#181513] overflow-hidden">
                      {isVideo ? (
                        <video src={publicUrl} className="h-full w-full object-cover" muted />
                      ) : (
                        <FallbackImage
                          src={publicUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[11px] text-[#E8DDCE]/80 truncate">
                        {item.fullPath}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        className="text-red-400 hover:text-red-300 p-1 shrink-0"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
        title="Delete Storage Asset?"
        description={`Remove "${deleting?.fullPath}" from Supabase Storage? Any resource or banner referencing this path will show a neutral placeholder until replaced.`}
        confirmLabel="Delete File"
        destructive
        onConfirm={handleDeleteAsset}
        onCancel={() => setDeleting(null)}
      />
    </AdminLayout>
  );
}
