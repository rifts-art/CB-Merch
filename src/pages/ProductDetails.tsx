import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, MessageSquare } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';
import { ImageGallery } from '../components/previews/ImageGallery';
import { VideoPreviewPlayer } from '../components/previews/VideoPreviewPlayer';
import { EmptyState } from '../components/ui/EmptyState';
import { useSite } from '../contexts/SiteContext';
import { fetchProductBySlug } from '../services/catalogService';
import { getPublicStorageUrl } from '../services/media';
import { formatDate, formatINR, isValidDestinationUrl, isValidHttpsUrl } from '../utils/formatters';
import type { Product } from '../types';

export default function ProductDetails() {
  const { slug } = useParams<{ slug: string }>();
  const { settings } = useSite();
  const [product, setProduct] = useState<Product | null>(null);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchProductBySlug(slug);
        if (!active) return;
        setConfigured(res.configured);
        setProduct(res.product);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load resource.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 animate-pulse">
          <div className="h-5 w-32 rounded bg-[#29231F] mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 aspect-[16/10] rounded-2xl bg-[#181513]" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-8 w-3/4 rounded bg-[#29231F]" />
              <div className="h-6 w-1/3 rounded bg-[#29231F]" />
              <div className="h-28 w-full rounded bg-[#181513]" />
              <div className="h-12 w-full rounded-lg bg-[#29231F]" />
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!configured) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-4xl px-4 py-20">
          <EmptyState
            title="Resource Temporarily Unavailable"
            description={
              settings.maintenance_message ||
              'Resources are currently being updated. Please check back shortly.'
            }
          />
        </div>
      </MainLayout>
    );
  }

  if (errorMsg || !product) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-4xl px-4 py-20">
          <EmptyState
            title="Resource Not Found"
            description={errorMsg || 'This editing resource may have been unpublished or removed.'}
            actionLabel="Return to Home"
            actionTo="/"
          />
        </div>
      </MainLayout>
    );
  }

  const bannerUrl = getPublicStorageUrl('product-banners', product.banner_path);
  const imagePreviews = (product.product_media || [])
    .filter((m) => m.media_type === 'image')
    .map((m, idx) => ({
      id: m.id,
      url: getPublicStorageUrl('product-previews', m.storage_path),
      alt: `${product.title} preview ${idx + 1}`,
    }));

  const galleryImages = [{ id: 'banner', url: bannerUrl, alt: product.title }, ...imagePreviews];
  const videoPreviews = (product.product_media || []).filter((m) => m.media_type === 'video');

  const freeDownloadUrl = product.external_download_url?.trim() || '';
  const hasValidFreeDownload =
    product.product_type === 'FREE' && Boolean(freeDownloadUrl) && isValidHttpsUrl(freeDownloadUrl);

  const contactUrl = settings.contact_destination_url?.trim() || '';
  const hasContactDestination = isValidDestinationUrl(contactUrl);

  return (
    <MainLayout>
      <div className="relative">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-texture-mesh opacity-60"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <Link
            to={product.product_type === 'FREE' ? '/twixtors' : '/premium'}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#E8DDCE]/75 hover:text-white transition-colors mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to {product.product_type === 'FREE' ? 'Twixtors' : 'Premium Resources'}
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left: Banner Gallery & Video Previews */}
            <div className="lg:col-span-7 space-y-6">
              <ImageGallery images={galleryImages} />

              {videoPreviews.map((vid) => (
                <VideoPreviewPlayer
                  key={vid.id}
                  videoUrl={getPublicStorageUrl('product-previews', vid.storage_path)}
                  posterUrl={bannerUrl || undefined}
                  title={product.title}
                />
              ))}
            </div>

            {/* Right: Resource Details & Download / Contact Admin Action */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl border border-[#29231F] bg-texture-surface p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#E8DDCE]/65">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span>{product.product_type === 'FREE' ? 'Free Twixtor' : 'Premium Resource'}</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
                {product.title}
              </h1>
            </div>

            <div className="flex items-baseline justify-between border-y border-[#29231F] py-4">
              <div>
                <div className="text-xs text-[#E8DDCE]/60">Price</div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-white tabular-nums">
                  {product.product_type === 'FREE' ? 'FREE' : formatINR(product.price_inr)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#E8DDCE]/60">Published</div>
                <div className="mt-0.5 text-sm font-medium text-[#E8DDCE] tabular-nums">
                  {formatDate(product.created_at)}
                </div>
              </div>
            </div>

            {product.description && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E8DDCE]/65">
                  Description
                </h2>
                <p className="mt-2 text-sm text-[#E8DDCE]/85 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}

            {product.product_type === 'FREE' ? (
              hasValidFreeDownload ? (
                <a
                  href={freeDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#795B45] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[48px]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Free Twixtor
                </a>
              ) : (
                <div className="rounded-xl border border-[#29231F] bg-[#111111] p-4 text-xs text-[#E8DDCE]/75 leading-relaxed">
                  The download link for this Twixtor clip has not been added by an administrator yet.
                </div>
              )
            ) : (
              <div className="rounded-xl border border-[#795B45]/40 bg-[#29231F]/35 p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Interested in this resource?
                  </h2>
                  <p className="mt-1.5 text-xs text-[#E8DDCE]/80 leading-relaxed">
                    Contact our admin to purchase this resource and receive download information.
                  </p>
                </div>

                {hasContactDestination ? (
                  contactUrl.startsWith('/') ? (
                    <Link
                      to={contactUrl}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#795B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[46px]"
                    >
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      {settings.contact_button_label || 'Contact Admin'}
                    </Link>
                  ) : (
                    <a
                      href={contactUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#795B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[46px]"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      {settings.contact_button_label || 'Contact Admin'}
                    </a>
                  )
                ) : (
                  <div className="rounded-lg border border-[#29231F] bg-[#111111] px-4 py-3 text-xs text-[#E8DDCE]/75 leading-relaxed">
                    No direct admin contact link is configured yet.{' '}
                    <Link to="/contact" className="text-white underline underline-offset-4">
                      View contact details
                    </Link>
                    .
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </MainLayout>
  );
}
