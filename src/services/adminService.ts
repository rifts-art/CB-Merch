import { isValidHttpsUrl } from '../utils/formatters';
import { invalidatePublicCatalogCache } from './catalogService';
import type {
  AdminInvitation,
  AdminOverviewStats,
  AdminRole,
  AdminUser,
  Announcement,
  ContentType,
  MediaLibraryItem,
  Product,
  ProductCategory,
  ProductType,
  SiteContentMap,
  SiteSettingsMap,
} from '../types';

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  let validJson = false;
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
      validJson = true;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const message =
      typeof parsed.error === 'string' && parsed.error.trim().length > 0
        ? parsed.error
        : `Request failed (${res.status}).`;
    throw new Error(message);
  }

  if (text && !validJson) {
    throw new Error('API endpoint returned an unexpected non-JSON response.');
  }

  return parsed as T;
}

// ---------------------------------------------------------------------------
// AUTHENTICATION & SESSION
// ---------------------------------------------------------------------------
export interface AdminSessionResponse {
  configured: boolean;
  authenticated: boolean;
  admin: AdminUser | null;
}

function normalizeAdminUser(raw: Record<string, unknown> | null | undefined): AdminUser | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.email !== 'string') return null;
  return {
    id: raw.id,
    auth_user_id: typeof raw.auth_user_id === 'string' ? raw.auth_user_id : raw.id,
    email: raw.email,
    role: raw.role === 'OWNER' ? 'OWNER' : 'ADMIN',
    invited_by: typeof raw.invited_by === 'string' ? raw.invited_by : null,
    created_at: typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString(),
  };
}

export async function fetchAdminSession(): Promise<AdminSessionResponse> {
  const data = await apiFetch<{
    configured?: boolean;
    authenticated?: boolean;
    admin?: Record<string, unknown> | null;
  }>('/api/admin-auth', { method: 'GET' });

  return {
    configured: Boolean(data.configured),
    authenticated: Boolean(data.authenticated),
    admin: normalizeAdminUser(data.admin),
  };
}

export async function loginAdmin(email: string, password: string): Promise<AdminUser> {
  const data = await apiFetch<{ admin?: Record<string, unknown> }>('/api/admin-auth', {
    method: 'POST',
    body: JSON.stringify({
      action: 'login',
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  const normalized = normalizeAdminUser(data.admin);
  if (!normalized) {
    throw new Error('Unable to establish administrator session.');
  }
  return normalized;
}

export async function logoutAdmin(): Promise<void> {
  await apiFetch('/api/admin-auth', { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// OVERVIEW
// ---------------------------------------------------------------------------
export async function fetchAdminOverviewStats(): Promise<AdminOverviewStats> {
  return apiFetch<AdminOverviewStats>('/api/admin-overview', { method: 'GET' });
}

// ---------------------------------------------------------------------------
// PRODUCTS (TWIXTORS & PREMIUM RESOURCES)
// ---------------------------------------------------------------------------
export async function fetchAdminProducts(productType?: ProductType): Promise<Product[]> {
  const qs = productType ? `?type=${encodeURIComponent(productType)}` : '';
  const data = await apiFetch<{ products?: Product[] }>(`/api/admin-products${qs}`, {
    method: 'GET',
  });
  return Array.isArray(data.products) ? data.products : [];
}

export interface SaveProductPayload {
  id?: string;
  title: string;
  slug: string;
  description: string;
  category: ProductCategory;
  product_type: ProductType;
  price_inr: number;
  banner_path: string;
  external_download_url: string;
  is_published: boolean;
  media_items: { media_type: 'image' | 'video'; storage_path: string; sort_order: number }[];
}

export async function saveProduct(payload: SaveProductPayload, _userId?: string): Promise<Product> {
  if (!payload.title.trim()) throw new Error('Title is required.');
  if (!payload.category) throw new Error('Category is required.');
  if (payload.product_type === 'FREE' && payload.price_inr !== 0) {
    throw new Error('Free Twixtors must have a price of ₹0.');
  }
  if (
    payload.product_type === 'PREMIUM' &&
    (!Number.isFinite(payload.price_inr) || payload.price_inr <= 0)
  ) {
    throw new Error('Premium resources must have a positive INR price.');
  }
  if (payload.product_type === 'FREE' && !payload.external_download_url.trim()) {
    throw new Error('Free Twixtors require an HTTPS external download link.');
  }
  if (payload.external_download_url.trim() && !isValidHttpsUrl(payload.external_download_url)) {
    throw new Error('External download URL must use HTTPS.');
  }
  if (payload.banner_path.trim() && !isValidHttpsUrl(payload.banner_path)) {
    throw new Error('Banner image URL must start with https://');
  }
  for (const m of payload.media_items) {
    if (!isValidHttpsUrl(m.storage_path)) {
      throw new Error('All preview image/video URLs must start with https://');
    }
  }

  const data = await apiFetch<{ product: Product }>('/api/admin-products', {
    method: payload.id ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
  invalidatePublicCatalogCache();
  return data.product;
}

export async function toggleProductPublish(productId: string, nextPublished: boolean): Promise<void> {
  await apiFetch('/api/admin-products', {
    method: 'PUT',
    body: JSON.stringify({
      id: productId,
      toggleOnly: true,
      is_published: nextPublished,
    }),
  });
  invalidatePublicCatalogCache();
}

export async function deleteProduct(productId: string, _userId?: string): Promise<void> {
  await apiFetch(`/api/admin-products?id=${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
  invalidatePublicCatalogCache();
}

// ---------------------------------------------------------------------------
// ANNOUNCEMENTS
// ---------------------------------------------------------------------------
export async function fetchAdminAnnouncements(): Promise<Announcement[]> {
  const data = await apiFetch<{ announcements?: Announcement[] }>('/api/admin-announcements', {
    method: 'GET',
  });
  return Array.isArray(data.announcements) ? data.announcements : [];
}

export async function saveAnnouncement(
  payload: {
    id?: string;
    title: string;
    description: string;
    image_path: string;
    is_published: boolean;
  },
  _userId?: string
): Promise<Announcement> {
  if (!payload.title.trim()) throw new Error('Announcement title is required.');
  if (payload.image_path.trim() && !isValidHttpsUrl(payload.image_path)) {
    throw new Error('Announcement image URL must start with https://');
  }

  const data = await apiFetch<{ announcement: Announcement }>('/api/admin-announcements', {
    method: payload.id ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
  invalidatePublicCatalogCache();
  return data.announcement;
}

export async function toggleAnnouncementPublish(
  id: string,
  nextPublished: boolean
): Promise<void> {
  await apiFetch('/api/admin-announcements', {
    method: 'PUT',
    body: JSON.stringify({
      id,
      toggleOnly: true,
      is_published: nextPublished,
    }),
  });
  invalidatePublicCatalogCache();
}

export async function deleteAnnouncement(id: string, _userId?: string): Promise<void> {
  await apiFetch(`/api/admin-announcements?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  invalidatePublicCatalogCache();
}

// ---------------------------------------------------------------------------
// SITE CONTENT CMS & OWNER SETTINGS
// ---------------------------------------------------------------------------
export async function upsertSiteContentEntries(
  entries: { content_key: string; content_value: string; content_type?: ContentType }[],
  _userId?: string
): Promise<void> {
  await apiFetch('/api/admin-cms', {
    method: 'PUT',
    body: JSON.stringify({
      kind: 'content',
      entries,
    }),
  });
  invalidatePublicCatalogCache();
}

export async function saveSiteContentMap(
  updates: SiteContentMap,
  userId?: string,
  typeMap: Record<string, ContentType> = {}
): Promise<void> {
  const entries = Object.entries(updates).map(([content_key, content_value]) => ({
    content_key,
    content_value,
    content_type: typeMap[content_key] || 'text',
  }));
  await upsertSiteContentEntries(entries, userId);
}

export async function updateSiteSettings(settings: SiteSettingsMap): Promise<void> {
  await apiFetch('/api/admin-cms', {
    method: 'PUT',
    body: JSON.stringify({
      kind: 'settings',
      settings,
    }),
  });
  invalidatePublicCatalogCache();
}

// ---------------------------------------------------------------------------
// HTTPS MEDIA LIBRARY
// ---------------------------------------------------------------------------
export async function fetchAdminMediaLibrary(): Promise<MediaLibraryItem[]> {
  const data = await apiFetch<{ items?: MediaLibraryItem[] }>('/api/admin-media', {
    method: 'GET',
  });
  return Array.isArray(data.items) ? data.items : [];
}

export async function addMediaLibraryItem(payload: {
  label?: string;
  url: string;
  media_type: 'image' | 'video';
  folder: string;
}): Promise<MediaLibraryItem> {
  if (!isValidHttpsUrl(payload.url)) {
    throw new Error('Media URL must start with https://');
  }
  const data = await apiFetch<{ item: MediaLibraryItem }>('/api/admin-media', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function deleteMediaLibraryItem(id: string): Promise<void> {
  await apiFetch(`/api/admin-media?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// ADMIN TEAM & INVITATIONS (OWNER ONLY)
// ---------------------------------------------------------------------------
export async function fetchAdminTeam(): Promise<{
  admins: AdminUser[];
  invitations: AdminInvitation[];
}> {
  const data = await apiFetch<{ admins?: AdminUser[]; invitations?: AdminInvitation[] }>(
    '/api/admin-team',
    { method: 'GET' }
  );
  return {
    admins: Array.isArray(data.admins) ? data.admins : [],
    invitations: Array.isArray(data.invitations) ? data.invitations : [],
  };
}

export async function createAdminInvite(email: string): Promise<{
  invitation: AdminInvitation;
  invite_token: string;
}> {
  return apiFetch<{ invitation: AdminInvitation; invite_token: string }>('/api/admin-team', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
}

export async function acceptAdminInvite(params: {
  token: string;
  email: string;
  password: string;
}): Promise<void> {
  await apiFetch('/api/admin-auth', {
    method: 'POST',
    body: JSON.stringify({
      action: 'accept-invite',
      token: params.token.trim(),
      email: params.email.trim().toLowerCase(),
      password: params.password,
    }),
  });
}

export async function updateAdminRole(adminId: string, role: AdminRole): Promise<void> {
  await apiFetch('/api/admin-team', {
    method: 'PUT',
    body: JSON.stringify({ id: adminId, role }),
  });
}

export async function removeAdminMember(adminId: string): Promise<void> {
  await apiFetch(`/api/admin-team?id=${encodeURIComponent(adminId)}`, {
    method: 'DELETE',
  });
}
