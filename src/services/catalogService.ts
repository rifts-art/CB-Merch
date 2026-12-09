import type {
  Announcement,
  Product,
  ProductType,
  SiteContentMap,
  SiteSettingsMap,
} from '../types';

export interface ProductQueryOptions {
  productType?: ProductType;
  category?: string;
  search?: string;
  sort?: 'latest' | 'oldest' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
}

export interface ProductListResult {
  items: Product[];
  total: number;
  configured: boolean;
}

interface PublicCatalogPayload {
  configured: boolean;
  products: Product[];
  announcements: Announcement[];
  content: SiteContentMap;
  settings: SiteSettingsMap;
}

export const DEFAULT_SITE_CONTENT: SiteContentMap = {
  hero_kicker: 'CBMerch · Chor Bazzar',
  hero_heading: 'EDIT WITHOUT LIMITS.',
  hero_subtitle: 'Your Editing Resources. One Marketplace.',
  hero_description:
    'Free Twixtor clips and admin-curated Color Corrections, Shake Presets, Effects, and Editing Packs for the Chor Bazzar community.',
  hero_banner_path: '',
  hero_bg_path: '',
  hero_primary_btn_label: 'Explore Twixtors',
  hero_primary_btn_dest: '/twixtors',
  hero_secondary_btn_label: 'Explore Premium',
  hero_secondary_btn_dest: '/premium',
  show_announcements_section: 'true',
  announcements_heading: 'Community Announcements',
  announcements_description: 'Latest drops, pack updates, and notes from the Chor Bazzar team.',
  show_featured_twixtors: 'true',
  featured_twixtors_heading: 'Twixtor Clips',
  featured_twixtors_description:
    'Free high-framerate clips ready to download from verified cloud storage.',
  twixtors_section_banner_path: '',
  show_featured_premium: 'true',
  featured_premium_heading: 'Premium Editing Resources',
  featured_premium_description:
    'Paid CCs, shakes, effects, and editing packs. Contact our admin to purchase.',
  premium_section_banner_path: '',
  nav_home_label: 'Home',
  nav_twixtors_label: 'Twixtors',
  nav_premium_label: 'Premium',
  nav_contact_label: 'Contact',
  twixtors_page_heading: 'Twixtors',
  twixtors_page_description:
    'All Twixtor clips are free to browse and download via external cloud-storage links.',
  premium_page_heading: 'Premium Editing Resources',
  premium_page_description:
    'Explore Color Corrections, Shake Presets, Effects, and Editing Packs. Contact an administrator to purchase.',
  about_heading: 'About CBMerch',
  about_paragraph_1:
    'CBMerch is the official resource library of the Chor Bazzar editing collective—bringing free Twixtor clips and premium editing packs together in one structured place.',
  about_paragraph_2:
    'Browse freely without creating an account. Download Twixtors directly or contact our admin team to purchase premium toolkits.',
  about_banner_path: '',
  contact_heading: 'Contact Admin',
  contact_description:
    'Reach out to our team to purchase premium resources, ask pack compatibility questions, or report broken links.',
  contact_promo_text:
    'All premium resource purchases are handled directly by our administrators.',
  footer_description:
    'Admin-managed digital editing-resource library for the Chor Bazzar community.',
  footer_copyright: '© CBMerch · Chor Bazzar Community',
  footer_note:
    'Free Twixtors open external cloud links. Premium packs are purchased directly through Admin Contact.',
};

export const DEFAULT_SITE_SETTINGS: SiteSettingsMap = {
  site_title: 'CBMerch',
  site_tagline: 'Your Editing Resources. One Marketplace.',
  contact_destination_url: '',
  contact_button_label: 'Contact Admin',
  contact_discord_handle: '',
  contact_email: '',
  support_hours: '',
  maintenance_message:
    'Resources are currently being updated by our administrators. Please check back shortly.',
};

const CATALOG_CACHE_TTL_MS = 10_000;
let cachedCatalog: { data: PublicCatalogPayload; fetchedAt: number } | null = null;
let pendingCatalogRequest: Promise<PublicCatalogPayload> | null = null;

export function invalidatePublicCatalogCache(): void {
  cachedCatalog = null;
  pendingCatalogRequest = null;
}

async function fetchPublicCatalogSnapshot(): Promise<PublicCatalogPayload> {
  if (cachedCatalog && Date.now() - cachedCatalog.fetchedAt < CATALOG_CACHE_TTL_MS) {
    return cachedCatalog.data;
  }

  if (pendingCatalogRequest) {
    return pendingCatalogRequest;
  }

  pendingCatalogRequest = (async () => {
    try {
      const res = await fetch('/api/public-catalog', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error('Resources could not be loaded right now.');
      }

      const raw = (await res.json()) as Partial<PublicCatalogPayload>;
      const snapshot: PublicCatalogPayload = {
        configured: Boolean(raw.configured),
        products: Array.isArray(raw.products) ? raw.products : [],
        announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
        content: { ...DEFAULT_SITE_CONTENT, ...(raw.content || {}) },
        settings: { ...DEFAULT_SITE_SETTINGS, ...(raw.settings || {}) },
      };

      cachedCatalog = { data: snapshot, fetchedAt: Date.now() };
      return snapshot;
    } finally {
      pendingCatalogRequest = null;
    }
  })();

  return pendingCatalogRequest;
}

function maskPremiumDownloadUrl(product: Product): Product {
  const sortedMedia = Array.isArray(product.product_media)
    ? [...product.product_media].sort((a, b) => a.sort_order - b.sort_order)
    : [];
  if (product.product_type === 'PREMIUM') {
    return { ...product, external_download_url: null, product_media: sortedMedia };
  }
  return { ...product, product_media: sortedMedia };
}

export async function fetchPublishedProducts(
  options: ProductQueryOptions = {}
): Promise<ProductListResult> {
  const snapshot = await fetchPublicCatalogSnapshot();
  if (!snapshot.configured) {
    return { items: [], total: 0, configured: false };
  }

  let filtered = snapshot.products
    .filter((p) => p.is_published)
    .map(maskPremiumDownloadUrl);

  if (options.productType) {
    filtered = filtered.filter((p) => p.product_type === options.productType);
  }
  if (options.category && options.category !== 'All') {
    filtered = filtered.filter((p) => p.category === options.category);
  }
  if (options.search && options.search.trim().length > 0) {
    const tokens = options.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    filtered = filtered.filter((p) => {
      const haystack = `${p.title} ${p.description || ''} ${p.category} ${p.slug}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  switch (options.sort) {
    case 'oldest':
      filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      break;
    case 'price_asc':
      filtered.sort(
        (a, b) =>
          a.price_inr - b.price_inr ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      break;
    case 'price_desc':
      filtered.sort(
        (a, b) =>
          b.price_inr - a.price_inr ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      break;
    case 'latest':
    default:
      filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
  }

  const page = Math.max(options.page ?? 1, 1);
  const pageSize = Math.min(Math.max(options.pageSize ?? 12, 1), 48);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    configured: true,
  };
}

export async function fetchProductBySlug(
  slug: string
): Promise<{ product: Product | null; configured: boolean }> {
  const snapshot = await fetchPublicCatalogSnapshot();
  if (!snapshot.configured) {
    return { product: null, configured: false };
  }

  const found = snapshot.products.find((p) => p.is_published && p.slug === slug);
  if (!found) {
    return { product: null, configured: true };
  }

  return { product: maskPremiumDownloadUrl(found), configured: true };
}

export async function fetchPublishedAnnouncements(): Promise<{
  items: Announcement[];
  configured: boolean;
}> {
  const snapshot = await fetchPublicCatalogSnapshot();
  if (!snapshot.configured) {
    return { items: [], configured: false };
  }

  const items = [...snapshot.announcements]
    .filter((a) => a.is_published)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return { items, configured: true };
}

export async function fetchPublicSiteConfig(): Promise<{
  content: SiteContentMap;
  settings: SiteSettingsMap;
  configured: boolean;
}> {
  try {
    const snapshot = await fetchPublicCatalogSnapshot();
    return {
      content: snapshot.content,
      settings: snapshot.settings,
      configured: snapshot.configured,
    };
  } catch {
    return {
      content: { ...DEFAULT_SITE_CONTENT },
      settings: { ...DEFAULT_SITE_SETTINGS },
      configured: false,
    };
  }
}
