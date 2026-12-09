import React, { useEffect, useState } from 'react';
import { Edit3, Eye, EyeOff, HardDrive, Plus, Trash2, X } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { DrivePickerModal } from '../components/admin/DrivePickerModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FallbackImage } from '../components/ui/FallbackImage';
import { TableRowSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  deleteAnnouncement,
  fetchAdminAnnouncements,
  saveAnnouncement,
  toggleAnnouncementPublish,
} from '../services/adminService';
import { getPublicStorageUrl, resolveMediaUrl } from '../services/media';
import { formatDate, isValidHttpsUrl } from '../utils/formatters';
import type { Announcement } from '../types';

export default function AnnouncementManagement() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminAnnouncements();
      setItems(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load announcements.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const openEditor = (item: Announcement | null) => {
    setEditing(item);
    if (item) {
      setTitle(item.title);
      setDescription(item.description);
      setImagePath(item.image_path || '');
      setIsPublished(item.is_published);
    } else {
      setTitle('');
      setDescription('');
      setImagePath('');
      setIsPublished(true);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (imagePath.trim() && !isValidHttpsUrl(imagePath.trim())) {
      showToast('Announcement image URL must start with https://', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveAnnouncement(
        {
          id: editing?.id,
          title,
          description,
          image_path: imagePath.trim(),
          is_published: isPublished,
        },
        user.id
      );
      showToast(editing ? 'Announcement updated.' : 'Announcement created.', 'success');
      setModalOpen(false);
      await loadAnnouncements();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save announcement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: Announcement) => {
    try {
      await toggleAnnouncementPublish(item.id, !item.is_published);
      setItems((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, is_published: !item.is_published } : a))
      );
      showToast(item.is_published ? 'Announcement unpublished.' : 'Announcement published.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleting || !user) return;
    try {
      await deleteAnnouncement(deleting.id, user.id);
      setItems((prev) => prev.filter((a) => a.id !== deleting.id));
      showToast('Announcement deleted.', 'success');
      setDeleting(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const previewUrl = isValidHttpsUrl(imagePath) ? resolveMediaUrl(imagePath) : '';

  return (
    <AdminLayout title="Manage Announcements" breadcrumb="Admin / Announcements">
      <div className="flex items-center justify-between gap-4 mb-6">
        <p className="text-xs text-[#E8DDCE]/75">
          Published announcements appear directly on the CBMerch homepage.
        </p>
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#795B45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C6B52] shrink-0 min-h-[42px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Announcement
        </button>
      </div>

      {loading ? (
        <TableRowSkeleton rows={4} />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-12 text-center">
          <p className="text-sm text-[#E8DDCE]/75">No announcements created yet.</p>
          <button
            type="button"
            onClick={() => openEditor(null)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#795B45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C6B52]"
          >
            <Plus className="h-4 w-4" /> Create First Announcement
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const imgUrl = getPublicStorageUrl('site-media', item.image_path);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#29231F] bg-[#161311] overflow-hidden flex flex-col"
              >
                {imgUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#111111]">
                    <FallbackImage
                      src={imgUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#E8DDCE]/55">
                      <span className="font-mono tabular-nums">{formatDate(item.created_at)}</span>
                      <span>{item.is_published ? 'Published' : 'Draft'}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-base font-semibold text-white">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1.5 text-xs text-[#E8DDCE]/75 line-clamp-3 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#29231F] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium border ${
                        item.is_published
                          ? 'border-emerald-700/50 bg-emerald-950/40 text-emerald-300'
                          : 'border-[#29231F] bg-[#111111] text-[#E8DDCE]/70'
                      }`}
                    >
                      {item.is_published ? (
                        <>
                          <Eye className="h-3 w-3" /> Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Draft
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="rounded-lg border border-[#29231F] p-2 text-[#E8DDCE]/75 hover:text-white hover:bg-[#29231F]"
                        aria-label="Edit announcement"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        className="rounded-lg border border-[#29231F] p-2 text-red-400 hover:bg-red-950/50"
                        aria-label="Delete announcement"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#795B45]/40 bg-[#161311] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#29231F] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-white">
                {editing ? 'Edit Announcement' : 'New Announcement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-[#E8DDCE]/70 hover:bg-[#29231F] hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                  Announcement Image HTTPS URL (Optional)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <input
                    type="url"
                    value={imagePath}
                    onChange={(e) => setImagePath(e.target.value)}
                    placeholder="https://example.com/announcement.jpg"
                    className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setDrivePickerOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[44px] shrink-0"
                  >
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    Pick from Drive
                  </button>
                  {imagePath && (
                    <div className="flex items-center gap-2 shrink-0">
                      {previewUrl && (
                        <img
                          src={previewUrl}
                          alt="Preview"
                          className="h-10 w-16 rounded object-cover border border-[#29231F]"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setImagePath('')}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs text-[#E8DDCE] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#795B45]"
                />
                Publish on homepage
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#29231F] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#29231F] min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
                >
                  {saving ? 'Saving...' : 'Save Announcement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Announcement?"
        description={`Permanently delete "${deleting?.title}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      <DrivePickerModal
        open={drivePickerOpen}
        mode="image"
        title="Select Announcement Image from Google Drive"
        onSelect={(url) => {
          setImagePath(url);
          setDrivePickerOpen(false);
        }}
        onClose={() => setDrivePickerOpen(false)}
      />
    </AdminLayout>
  );
}
