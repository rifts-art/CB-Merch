import React, { useEffect, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { saveProduct, uploadStorageAsset } from '../../services/adminService';
import { getPublicStorageUrl } from '../../services/supabase';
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
  const [isPublished, setIsPublished] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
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

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const path = await uploadStorageAsset('product-banners', file, 'banners');
      setBannerPath(path);
      showToast('Banner uploaded.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Banner upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePreviewUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'video'
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded: MediaDraft[] = [];
      for (const file of files) {
        const path = await uploadStorageAsset(
          'product-previews',
          file,
          kind === 'video' ? 'videos' : 'images'
        );
        uploaded.push({ media_type: kind, storage_path: path });
      }
      setMediaItems((prev) => [...prev, ...uploaded]);
      showToast(`${uploaded.length} preview file(s) uploaded.`, 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Preview upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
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
          banner_path: bannerPath,
          external_download_url: productType === 'FREE' ? externalUrl : '',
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
              <input
                id="prod-dl-url"
                type="url"
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[44px]"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-[#29231F] bg-[#111111] px-4 py-3 text-xs text-[#E8DDCE]/75">
              Premium resources display the Contact Admin prompt so visitors message your team to
              purchase.
            </div>
          )}

          {/* Banner Upload */}
          <div>
            <label className="block text-xs font-medium text-[#E8DDCE] mb-1.5">
              Banner Image (JPG, PNG, WebP · max 10 MB)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-4 py-2.5 text-xs font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[40px]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {bannerPath ? 'Replace Banner' : 'Upload Banner'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleBannerUpload}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
              {bannerPath && (
                <div className="flex items-center gap-2">
                  <img
                    src={getPublicStorageUrl('product-banners', bannerPath)}
                    alt="Banner preview"
                    className="h-10 w-14 rounded object-cover border border-[#29231F]"
                  />
                  <button
                    type="button"
                    onClick={() => setBannerPath('')}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Image & Video Previews */}
          <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 space-y-3">
            <div className="text-xs font-medium text-white">Image & Video Previews (Optional)</div>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#29231F] bg-[#181513] px-3.5 py-2 text-xs text-[#E8DDCE] hover:border-[#795B45] min-h-[38px]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Add Image Previews
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handlePreviewUpload(e, 'image')}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#29231F] bg-[#181513] px-3.5 py-2 text-xs text-[#E8DDCE] hover:border-[#795B45] min-h-[38px]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Add Video Preview (MP4/WebM ≤ 50 MB)
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => handlePreviewUpload(e, 'video')}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
            </div>

            {mediaItems.length > 0 && (
              <ul className="space-y-1.5 pt-2">
                {mediaItems.map((m, idx) => (
                  <li
                    key={`${m.storage_path}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#181513] px-3 py-1.5 text-xs"
                  >
                    <span className="truncate text-[#E8DDCE]/80">
                      <strong className="uppercase text-white mr-2">{m.media_type}</strong>
                      {m.storage_path}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaItems((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      className="text-red-400 hover:text-red-300 p-1"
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
              disabled={saving || uploading}
              className="rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] disabled:opacity-50 min-h-[44px]"
            >
              {uploading ? 'Uploading...' : saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Save Resource'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
