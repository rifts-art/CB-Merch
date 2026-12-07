export function formatINR(amount: number): string {
  if (amount <= 0) return 'FREE';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function generateSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidDestinationUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('mailto:')) return trimmed.length > 7;
  return isValidHttpsUrl(trimmed);
}

export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm'];

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export function validateUploadFile(file: File, kind: 'image' | 'video'): string | null {
  if (kind === 'image') {
    if (!IMAGE_MIME_TYPES.includes(file.type)) {
      return 'Only JPG, PNG, and WebP images are permitted.';
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return 'Image must be 10 MB or smaller.';
    }
  } else if (kind === 'video') {
    if (!VIDEO_MIME_TYPES.includes(file.type)) {
      return 'Only MP4 and WebM video previews are permitted.';
    }
    if (file.size > MAX_VIDEO_BYTES) {
      return 'Video preview must be 50 MB or smaller.';
    }
  }
  return null;
}
