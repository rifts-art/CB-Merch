import { Link } from 'react-router-dom';
import { ArrowUpRight, Play } from 'lucide-react';
import { FallbackImage } from '../ui/FallbackImage';
import { getPublicStorageUrl } from '../../services/media';
import { formatINR } from '../../utils/formatters';
import type { Product } from '../../types';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const bannerUrl = getPublicStorageUrl('product-banners', product.banner_path);
  const hasVideoPreview = product.product_media?.some((m) => m.media_type === 'video');

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col rounded-xl border border-[#29231F] bg-texture-surface overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#795B45]/70 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-[#795B45]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1D1916]">
        <FallbackImage
          src={bannerUrl}
          alt={product.title}
          placeholderLabel={product.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          className="pointer-events-none absolute inset-0 overlay-media-scrim"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-halftone-dense opacity-0 transition-opacity duration-300 group-hover:opacity-45"
          aria-hidden="true"
        />
        {hasVideoPreview && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-[11px] font-medium text-[#E8DDCE]/90">
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Video preview</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#E8DDCE]/65">
          <span className="truncate">{product.category}</span>
          <span className="font-mono tabular-nums font-semibold text-white shrink-0">
            {product.product_type === 'FREE' ? 'FREE' : formatINR(product.price_inr)}
          </span>
        </div>

        <h3 className="mt-2 font-display text-lg font-semibold text-white group-hover:text-[#E8DDCE] transition-colors line-clamp-1">
          {product.title}
        </h3>

        {product.description ? (
          <p className="mt-1.5 text-sm text-[#E8DDCE]/70 line-clamp-2 leading-relaxed flex-1">
            {product.description}
          </p>
        ) : (
          <div className="flex-1" />
        )}

        <div className="mt-4 pt-3.5 border-t border-[#29231F] flex items-center justify-between text-xs">
          <span className="text-[#E8DDCE]/60">
            {product.product_type === 'FREE' ? 'Free Twixtor Clip' : 'Premium Resource'}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-[#E8DDCE] group-hover:text-white">
            {product.product_type === 'FREE' ? 'Download' : 'View & Contact'}
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
