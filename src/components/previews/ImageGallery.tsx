import { useState } from 'react';
import { FallbackImage } from '../ui/FallbackImage';

interface ImageGalleryProps {
  images: { id: string; url: string; alt: string }[];
}

export function ImageGallery({ images }: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) return null;
  const current = images[activeIndex] || images[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#29231F] bg-texture-surface">
        <FallbackImage
          src={current.url}
          alt={current.alt}
          loading="eager"
          className="h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0 overlay-media-scrim opacity-55"
          aria-hidden="true"
        />
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative aspect-[4/3] overflow-hidden rounded-lg border transition-all ${
                idx === activeIndex
                  ? 'border-[#795B45] ring-1 ring-[#795B45]'
                  : 'border-[#29231F] opacity-70 hover:opacity-100'
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              <FallbackImage src={img.url} alt={img.alt} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
