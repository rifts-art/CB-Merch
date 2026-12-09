import { Link } from 'react-router-dom';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#29231F] bg-texture-surface px-6 py-12 text-center max-w-2xl mx-auto">
      <div
        className="pointer-events-none absolute inset-0 bg-halftone-dense opacity-45"
        aria-hidden="true"
      />
      <div className="relative">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[#795B45]/35 bg-[#29231F]/80">
          <FolderOpen className="h-5 w-5 text-[#E8DDCE]" aria-hidden="true" />
        </div>
        <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
        <p className="mt-2 text-sm text-[#E8DDCE]/75 leading-relaxed max-w-md mx-auto">
          {description}
        </p>

      {actionLabel && actionTo && (
        <div className="mt-6">
          <Link
            to={actionTo}
            className="inline-flex items-center justify-center rounded-lg border border-[#795B45]/50 bg-[#29231F] px-5 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[42px]"
          >
            {actionLabel}
          </Link>
        </div>
      )}

      {actionLabel && onAction && (
        <div className="mt-6">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center rounded-lg border border-[#795B45]/50 bg-[#29231F] px-5 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors min-h-[42px]"
          >
            {actionLabel}
          </button>
        </div>
      )}
      </div>
    </div>
  );
}
