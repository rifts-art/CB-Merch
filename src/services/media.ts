export function resolveMediaUrl(urlOrPath: string | null | undefined): string {
  if (!urlOrPath) return '';
  const trimmed = urlOrPath.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '';
}

export function getPublicStorageUrl(
  _bucket: 'product-banners' | 'product-previews' | 'site-media',
  path: string | null | undefined
): string {
  return resolveMediaUrl(path);
}
