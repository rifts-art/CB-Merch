export type ProductType = 'FREE' | 'PREMIUM';

export type TwixtorCategory =
  | 'Twixtor Clips'
  | 'Anime Twixtors'
  | 'Sports & Action Twixtors'
  | 'Cinema & IRL Twixtors';

export type PremiumCategory =
  | 'Color Corrections (CCs)'
  | 'Shake Presets'
  | 'Effects'
  | 'Editing Packs'
  | 'Other Editing Resources';

export type ProductCategory = TwixtorCategory | PremiumCategory;

export const TWIXTOR_CATEGORIES: TwixtorCategory[] = [
  'Twixtor Clips',
  'Anime Twixtors',
  'Sports & Action Twixtors',
  'Cinema & IRL Twixtors',
];

export const PREMIUM_CATEGORIES: PremiumCategory[] = [
  'Color Corrections (CCs)',
  'Shake Presets',
  'Effects',
  'Editing Packs',
  'Other Editing Resources',
];

export interface ProductMedia {
  id: string;
  product_id: string;
  media_type: 'image' | 'video';
  storage_path: string;
  sort_order: number;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  category: ProductCategory;
  product_type: ProductType;
  price_inr: number;
  banner_path: string | null;
  external_download_url?: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  product_media?: ProductMedia[];
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  image_path: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type ContentType = 'text' | 'image' | 'url' | 'boolean';

export interface SiteContentRow {
  id: string;
  content_key: string;
  content_value: string;
  content_type: ContentType;
  updated_at: string;
  updated_by: string | null;
}

export type SiteContentMap = Record<string, string>;
export type SiteSettingsMap = Record<string, string>;

export type AdminRole = 'OWNER' | 'ADMIN';

export interface AdminUser {
  id: string;
  auth_user_id: string;
  email: string;
  role: AdminRole;
  invited_by: string | null;
  created_at: string;
}

export interface AdminInvitation {
  id: string;
  email: string;
  role: 'ADMIN';
  expires_at: string;
  accepted_at: string | null;
  invited_by: string;
  created_at: string;
}

export interface AdminOverviewStats {
  totalProducts: number;
  publishedProducts: number;
  freeTwixtors: number;
  premiumResources: number;
  totalAnnouncements: number;
  publishedAnnouncements: number;
  totalAdmins: number;
}

export interface StorageObjectItem {
  bucket: 'product-banners' | 'product-previews' | 'site-media';
  name: string;
  fullPath: string;
  created_at?: string;
}
