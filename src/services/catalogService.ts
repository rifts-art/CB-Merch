import { isSupabaseConfigured, supabase } from './supabase';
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

function maskPremiumDownloadUrl(product: Product): Product {
  if (product.product_type === 'PREMIUM') {
    return { ...product, external_download_url: null };
  }
  return product;
}

export async function fetchPublishedProducts(
  options: ProductQueryOptions = {}
): Promise<ProductListResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { items: [], total: 0, configured: false };
  }

  const page = Math.max(options.page ?? 1, 1);
  const pageSize = Math.min(Math.max(options.pageSize ?? 12, 1), 48);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('products')
    .select(
      'id, title, slug, description, category, product_type, price_inr, banner_path, external_download_url, is_published, created_at, updated_at, product_media(id, product_id, media_type, storage_path, sort_order)',
      { count: 'exact' }
    )
    .eq('is_published', true);

  if (options.productType) {
    query = query.eq('product_type', options.productType);
  }
  if (options.category && options.category !== 'All') {
    query = query.eq('category', options.category);
  }
  if (options.search && options.search.trim().length > 0) {
    const term = options.search.trim().replace(/[%_]/g, '');
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  }

  switch (options.sort) {
    case 'oldest':
      query = query.order('created_at', { ascending: true });
      break;
    case 'price_asc':
      query = query.order('price_inr', { ascending: true }).order('created_at', { ascending: false });
      break;
    case 'price_desc':
      query = query.order('price_inr', { ascending: false }).order('created_at', { ascending: false });
      break;
    case 'latest':
    default:
      query = query.order('created_at', { ascending: false });
      break;
  }

  const { data, error, count } = await query.range(from, to);
  if (error) {
    throw new Error('Resources could not be loaded right now.');
  }

  const items = (data || []).map((row) =>
    maskPremiumDownloadUrl({
      ...(row as Product),
      product_media: Array.isArray(row.product_media)
        ? [...row.product_media].sort((a, b) => a.sort_order - b.sort_order)
        : [],
    })
  );

  return {
    items,
    total: count ?? items.length,
    configured: true,
  };
}

export async function fetchProductBySlug(
  slug: string
): Promise<{ product: Product | null; configured: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    return { product: null, configured: false };
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, title, slug, description, category, product_type, price_inr, banner_path, external_download_url, is_published, created_at, updated_at, product_media(id, product_id, media_type, storage_path, sort_order)'
    )
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();

  if (error) {
    throw new Error('Unable to load this resource right now.');
  }

  if (!data) {
    return { product: null, configured: true };
  }

  const product = maskPremiumDownloadUrl({
    ...(data as Product),
    product_media: Array.isArray(data.product_media)
      ? [...data.product_media].sort((a, b) => a.sort_order - b.sort_order)
      : [],
  });

  return { product, configured: true };
}

export async function fetchPublishedAnnouncements(): Promise<{
  items: Announcement[];
  configured: boolean;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { items: [], configured: false };
  }

  const { data, error } = await supabase
    .from('announcements')
    .select('id, title, description, image_path, is_published, created_at, updated_at')
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (error) {
    return { items: [], configured: true };
  }

  return {
    items: (data || []) as Announcement[],
    configured: true,
  };
}

export async function fetchPublicSiteConfig(): Promise<{
  content: SiteContentMap;
  settings: SiteSettingsMap;
  configured: boolean;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      content: { ...DEFAULT_SITE_CONTENT },
      settings: { ...DEFAULT_SITE_SETTINGS },
      configured: false,
    };
  }

  const [contentRes, settingsRes] = await Promise.all([
    supabase.from('site_content').select('content_key, content_value'),
    supabase.from('site_settings').select('setting_key, setting_value'),
  ]);

  const content: SiteContentMap = { ...DEFAULT_SITE_CONTENT };
  if (contentRes.data) {
    for (const row of contentRes.data) {
      content[row.content_key] = row.content_value;
    }
  }

  const settings: SiteSettingsMap = { ...DEFAULT_SITE_SETTINGS };
  if (settingsRes.data) {
    for (const row of settingsRes.data) {
      settings[row.setting_key] = row.setting_value;
    }
  }

  return { content, settings, configured: true };
}
