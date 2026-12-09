import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface FallbackImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  placeholderLabel?: string;
}

export function FallbackImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  placeholderLabel,
}: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#241E1A] via-[#171412] to-[#111111] bg-halftone text-[#E8DDCE]/55 p-6 text-center overflow-hidden ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="pointer-events-none absolute inset-0 overlay-media-scrim opacity-50"
          aria-hidden="true"
        />
        <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[#795B45]/30 bg-[#111111]/70 mb-2.5">
          <Film className="h-4 w-4 text-[#795B45]" aria-hidden="true" />
        </div>
        <span className="relative z-10 text-xs font-medium text-[#E8DDCE]/70 line-clamp-2 max-w-[200px]">
          {placeholderLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
