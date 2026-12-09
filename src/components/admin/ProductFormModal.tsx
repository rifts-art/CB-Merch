import React, { useEffect, useState } from 'react';
import { HardDrive, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { saveProduct } from '../../services/adminService';
import { resolveMediaUrl } from '../../services/media';
import { DrivePickerModal } from './DrivePickerModal';
import { generateSlug, isValidHttpsUrl } from '../../utils/formatters';
import {
  PREMIUM_CATEGORIES,
  TWIXTOR_CATEGORIES,
  type Product,
  type ProductCategory,
  type ProductType,
} from '../../types';

interface ProductFormModalProps {
  open: boolean;
  defaultProductType: ProductType;
  editingProduct: Product | null;
  onClose: () => void;
  onSaved: () => void;
}

interface MediaDraft {
  media_type: 'image' | 'video';
  storage_path: string;
}

export function ProductFormModal({
  open,
  defaultProductType,
  editingProduct,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [productType, setProductType] = useState<ProductType>(defaultProductType);
  const [category, setCategory] = useState<ProductCategory>(
    defaultProductType === 'FREE' ? TWIXTOR_CATEGORIES[0] : PREMIUM_CATEGORIES[0]
  );
  const [priceInr, setPriceInr] = useState(defaultProductType === 'FREE' ? '0' : '199');
  const [bannerPath, setBannerPath] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [mediaItems, setMediaItems] = useState<MediaDraft[]>([]);
  const [draftMediaType, setDraftMediaType] = useState<'image' | 'video'>('image');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [driveTarget, setDriveTarget] = useState<'download' | 'banner' | 'preview' | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setDraftMediaUrl('');
    setDraftMediaType('image');
    if (editingProduct) {
      setTitle(editingProduct.title);
      setSlug(editingProduct.slug);
      setSlugTouched(true);
      setDescription(editingProduct.description || '');
      setProductType(editingProduct.product_type);
      setCategory(editingProduct.category);
      setPriceInr(String(editingProduct.price_inr));
      setBannerPath(editingProduct.banner_path || '');
      setExternalUrl(editingProduct.external_download_url || '');
      setMediaItems(
        (editingProduct.product_media || []).map((m) => ({
          media_type: m.media_type,
          storage_path: m.storage_path,
        }))
      );
      setIsPublished(editingProduct.is_published);
    } else {
      setTitle('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setProductType(defaultProductType);
      setCategory(defaultProductType === 'FREE' ? TWIXTOR_CATEGORIES[0] : PREMIUM_CATEGORIES[0]);
      setPriceInr(defaultProductType === 'FREE' ? '0' : '199');
      setBannerPath('');
      setExternalUrl('');
      setMediaItems([]);
      setIsPublished(true);
    }
  }, [open, editingProduct, defaultProductType]);

  if (!open) return null;

  const availableCategories = productType === 'FREE' ? TWIXTOR_CATEGORIES : PREMIUM_CATEGORIES;

  const handleAddPreviewUrl = () => {
    const trimmed = draftMediaUrl.trim();
    if (!trimmed) return;
    if (!isValidHttpsUrl(trimmed)) {
      setErrorMsg('Preview media URL must start with https://');
      return;
    }
    setErrorMsg(null);
    setMediaItems((prev) => [...prev, { media_type: draftMediaType, storage_path: trimmed }]);
    setDraftMediaUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    const parsedPrice = productType === 'FREE' ? 0 : Number(priceInr);
    if (!title.trim()) {
      setErrorMsg('Title is required.');
      return;
    }
    if (!slug.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setErrorMsg('Slug must contain only lowercase letters, numbers, and hyphens.');
      return;
    }
    if (productType === 'FREE' && !externalUrl.trim()) {
      setErrorMsg('Free Twixtors require an external HTTPS download link.');
      return;
    }
    if (externalUrl.trim() && !isValidHttpsUrl(externalUrl.trim())) {
      setErrorMsg('External download link must start with https://');
      return;
    }
    if (bannerPath.trim() && !isValidHttpsUrl(bannerPath.trim())) {
      setErrorMsg('Banner image URL must start with https://');
      return;
    }
    if (productType === 'PREMIUM' && (!Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
      setErrorMsg('Premium resources must have a positive INR price.');
      return;
    }

    setSaving(true);
    try {
      await saveProduct(
        {
          id: editingProduct?.id,
          title,
          slug,
          description,
          category,
          product_type: productType,
          price_inr: parsedPrice,
          banner_path: bannerPath.trim(),
          external_download_url: productType === 'FREE' ? externalUrl.trim() : '',
          is_published: isPublished,
          media_items: mediaItems.map((m, idx) => ({ ...m, sort_order: idx })),
        },
        user.id
      );
      showToast(editingProduct ? 'Resource updated.' : 'Resource added.', 'success');
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save resource.');
    } finally {
      setSaving(false);
    }
  };

  const bannerPreviewUrl = isValidHttpsUrl(bannerPath) ? resolveMediaUrl(bannerPath) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
    >
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-[#795B45]/40 bg-[#161311] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#29231F] px-6 py-4">
          <h2 id="product-form-title" className="font-display text-lg font-semibold text-white">
            {editingProduct
              ? `Edit ${productType === 'FREE' ? 'Twixtor' : 'Premium Resource'}`
              : `Add ${productType === 'FREE' ? 'Free Twixtor' : 'Premium Resource'}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#E8DDCE]/70 hover:bg-[#29231F] hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-800/60 bg-red-950/50 px-4 py-3 text-xs text-red-200"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-title" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Title *
              </label>
              <input
                id="prod-title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugTouched) setSlug(generateSlug(val));
                }}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="prod-slug" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                URL Slug *
              </label>
              <input
                id="prod-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(generateSlug(e.target.value));
                }}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-cat" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                Category *
              </label>
              <select
                id="prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {productType === 'PREMIUM' ? (
              <div>
                <label htmlFor="prod-price" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                  Price (INR) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={1}
                  required
                  value={priceInr}
                  onChange={(e) => setPriceInr(e.target.value)}
                  className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
                />
              </div>
            ) : (
              <div className="flex items-end pb-2.5">
                <div className="text-xs text-[#E8DDCE]/75">
                  Twixtor clips are always <strong className="text-white">FREE (₹0)</strong>.
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
              Description {productType === 'FREE' ? '(Optional)' : ''}
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Software compatibility, frame rate, or pack details..."
              className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 text-sm text-white focus:border-[#795B45] focus:outline-none"
            />
          </div>

          {productType === 'FREE' ? (
            <div>
              <label htmlFor="prod-dl-url" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
                External Download Link * (Google Drive, MediaFire, Dropbox, MEGA, etc.)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="prod-dl-url"
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setDriveTarget('download')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3.5 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[44px] shrink-0"
                >
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  Pick from Drive
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#29231F] bg-[#111111] px-4 py-3 text-xs text-[#E8DDCE]/75">
              Premium resources display the Contact Admin prompt so visitors message your team to
              purchase.
            </div>
          )}

          {/* Banner Image URL */}
          <div>
            <label htmlFor="prod-banner-url" className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
              Banner Image HTTPS URL (Optional)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                id="prod-banner-url"
                type="url"
                value={bannerPath}
                onChange={(e) => setBannerPath(e.target.value)}
                placeholder="https://example.com/banner.jpg"
                className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
              <button
                type="button"
                onClick={() => setDriveTarget('banner')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3.5 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[44px] shrink-0"
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                Pick from Drive
              </button>
              {bannerPath && (
                <div className="flex items-center gap-2 shrink-0">
                  {bannerPreviewUrl && (
                    <img
                      src={bannerPreviewUrl}
                      alt="Banner preview"
                      className="h-10 w-16 rounded object-cover border border-[#29231F]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setBannerPath('')}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Image & Video Previews */}
          <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3">
            <div className="text-xs font-medium text-white">Image & Video Previews (HTTPS URLs)</div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                aria-label="Preview media type"
                value={draftMediaType}
                onChange={(e) => setDraftMediaType(e.target.value as 'image' | 'video')}
                className="rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
              >
                <option value="image">Image</option>
                <option value="video">Video (MP4/WebM)</option>
              </select>
              <input
                type="url"
                value={draftMediaUrl}
                onChange={(e) => setDraftMediaUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPreviewUrl();
                  }
                }}
                placeholder={
                  draftMediaType === 'video'
                    ? 'https://example.com/preview.mp4'
                    : 'https://example.com/preview.webp'
                }
                className="flex-1 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
              />
              <button
                type="button"
                onClick={() => setDriveTarget('preview')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#29231F] bg-[#181513] px-3 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] hover:text-white transition-colors min-h-[40px] shrink-0"
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                Drive
              </button>
              <button
                type="button"
                onClick={handleAddPreviewUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-3.5 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[40px] shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add URL
              </button>
            </div>

            {mediaItems.length > 0 && (
              <ul className="space-y-1.5 pt-2">
                {mediaItems.map((m, idx) => (
                  <li
                    key={`${m.storage_path}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#181513] px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-mono text-[11px] text-[#E8DDCE]/80">
                      <strong className="font-sans uppercase text-white mr-2">{m.media_type}</strong>
                      {m.storage_path}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaItems((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      className="text-red-400 hover:text-red-300 p-1 shrink-0"
                      aria-label="Remove media item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="inline-flex items-center gap-2.5 text-xs text-[#E8DDCE] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-[#795B45]"
            />
            Publish immediately on public website
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#29231F] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#29231F] min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Save Resource'}
            </button>
          </div>
        </form>
      </div>

      <DrivePickerModal
        open={Boolean(driveTarget)}
        mode={
          driveTarget === 'download'
            ? 'download'
            : driveTarget === 'banner'
              ? 'image'
              : draftMediaType
        }
        title={
          driveTarget === 'download'
            ? 'Select Twixtor Download File from Google Drive'
            : driveTarget === 'banner'
              ? 'Select Resource Banner from Google Drive'
              : 'Select Preview Media from Google Drive'
        }
        onSelect={(url, file) => {
          if (driveTarget === 'download') {
            setExternalUrl(url);
          } else if (driveTarget === 'banner') {
            setBannerPath(url);
          } else if (driveTarget === 'preview') {
            const detectedType = file.mimeType.startsWith('video/') ? 'video' : 'image';
            setMediaItems((prev) => [...prev, { media_type: detectedType, storage_path: url }]);
          }
          setDriveTarget(null);
        }}
        onClose={() => setDriveTarget(null)}
      />
    </div>
  );
}
