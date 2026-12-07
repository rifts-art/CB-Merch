import { useState } from 'react';
import { Play } from 'lucide-react';

interface VideoPreviewPlayerProps {
  videoUrl: string;
  posterUrl?: string;
  title: string;
}

export function VideoPreviewPlayer({ videoUrl, posterUrl, title }: VideoPreviewPlayerProps) {
  const [activated, setActivated] = useState(false);

  return (
    <div className="rounded-2xl border border-[#29231F] bg-[#181513] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#29231F] flex items-center justify-between text-xs text-[#E8DDCE]/75">
        <span className="font-medium text-white">Video Preview</span>
        <span>Loads on demand</span>
      </div>

      {!activated ? (
        <div className="relative aspect-video w-full bg-[#111111] flex items-center justify-center overflow-hidden">
          {posterUrl && (
            <img
              src={posterUrl}
              alt={`${title} video preview poster`}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/25" />
          <button
            type="button"
            onClick={() => setActivated(true)}
            className="relative z-10 inline-flex items-center gap-2.5 rounded-xl border border-[#E8DDCE]/25 bg-[#29231F]/90 backdrop-blur-md px-5 py-3 text-sm font-semibold text-white hover:bg-[#795B45] transition-colors min-h-[44px]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Load & Play Preview
          </button>
        </div>
      ) : (
        <div className="aspect-video w-full bg-black">
          <video
            src={videoUrl}
            poster={posterUrl}
            controls
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload"
            className="h-full w-full object-contain"
          >
            Your browser does not support HTML5 video playback.
          </video>
        </div>
      )}
    </div>
  );
}
