import { isSupabaseConfigured, supabase } from './supabase';
import { isValidHttpsUrl, validateUploadFile } from '../utils/formatters';
import type {
  AdminInvitation,
  AdminOverviewStats,
  AdminRole,
  AdminUser,
  Announcement,
  ContentType,
  Product,
  ProductCategory,
  ProductType,
  SiteContentMap,
  SiteSettingsMap,
  StorageObjectItem,
} from '../types';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export async function fetchAdminProfile(authUserId: string): Promise<AdminUser | null> {
  const client = requireClient();
  const { data, error } = await client
    .from('admins')
    .select('*')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as AdminUser | null;
}

export async function fetchAdminOverviewStats(): Promise<AdminOverviewStats> {
  const client = requireClient();

  const [
    totalProductsRes,
    publishedProductsRes,
    freeRes,
    premiumRes,
    totalAnnRes,
    pubAnnRes,
    adminsRes,
  ] = await Promise.all([
    client.from('products').select('id', { count: 'exact', head: true }),
    client.from('products').select('id', { count: 'exact', head: true }).eq('is_published', true),
    client.from('products').select('id', { count: 'exact', head: true }).eq('product_type', 'FREE'),
    client.from('products').select('id', { count: 'exact', head: true }).eq('product_type', 'PREMIUM'),
    client.from('announcements').select('id', { count: 'exact', head: true }),
    client.from('announcements').select('id', { count: 'exact', head: true }).eq('is_published', true),
    client.from('admins').select('id', { count: 'exact', head: true }),
  ]);

  return {
    totalProducts: totalProductsRes.count ?? 0,
    publishedProducts: publishedProductsRes.count ?? 0,
    freeTwixtors: freeRes.count ?? 0,
    premiumResources: premiumRes.count ?? 0,
    totalAnnouncements: totalAnnRes.count ?? 0,
    publishedAnnouncements: pubAnnRes.count ?? 0,
    totalAdmins: adminsRes.count ?? 0,
  };
}

export async function fetchAdminProducts(productType?: ProductType): Promise<Product[]> {
  const client = requireClient();
  let query = client
    .from('products')
    .select('*, product_media(*)')
    .order('created_at', { ascending: false });

  if (productType) {
    query = query.eq('product_type', productType);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data || []).map((row) => ({
    ...(row as Product),
    product_media: Array.isArray(row.product_media)
      ? [...row.product_media].sort((a, b) => a.sort_order - b.sort_order)
      : [],
  }));
}

export async function uploadStorageAsset(
  bucket: 'product-banners' | 'product-previews' | 'site-media',
  file: File,
  folder: string
): Promise<string> {
  const client = requireClient();
  const kind =
    bucket === 'product-previews' && file.type.startsWith('video/') ? 'video' : 'image';

  const errMsg = validateUploadFile(file, kind);
  if (errMsg) throw new Error(errMsg);

  const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
  const objectPath = `${folder}/${crypto.randomUUID()}.${safeExt}`;

  const { error } = await client.storage.from(bucket).upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) throw new Error(error.message);
  return objectPath;
}

export async function listBucketAssets(
  bucket: 'product-banners' | 'product-previews' | 'site-media'
): Promise<StorageObjectItem[]> {
  const client = requireClient();
  const folders =
    bucket === 'product-banners'
      ? ['banners']
      : bucket === 'product-previews'
        ? ['images', 'videos']
        : ['hero', 'sections', 'announcements', 'backgrounds', 'about'];

  const results: StorageObjectItem[] = [];
  for (const folder of folders) {
    const { data } = await client.storage.from(bucket).list(folder, {
      limit: 100,
      sortBy: { column: 'created_at', order: 'desc' },
    });
    if (data) {
      for (const item of data) {
        if (item.name && !item.name.endsWith('/')) {
          results.push({
            bucket,
            name: item.name,
            fullPath: `${folder}/${item.name}`,
            created_at: item.created_at ?? undefined,
          });
        }
      }
    }
  }
  return results;
}

export async function deleteStorageAsset(
  bucket: 'product-banners' | 'product-previews' | 'site-media',
  fullPath: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage.from(bucket).remove([fullPath]);
  if (error) throw new Error(error.message);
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

export async function saveProduct(payload: SaveProductPayload, userId: string): Promise<Product> {
  const client = requireClient();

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

  const recordData = {
    title: payload.title.trim(),
    slug: payload.slug.trim(),
    description: payload.description.trim(),
    category: payload.category,
    product_type: payload.product_type,
    price_inr: payload.product_type === 'FREE' ? 0 : Math.round(payload.price_inr),
    banner_path: payload.banner_path || '',
    external_download_url:
      payload.product_type === 'FREE' ? payload.external_download_url.trim() : null,
    is_published: payload.is_published,
  };

  let saved: Product;
  if (payload.id) {
    const { data, error } = await client
      .from('products')
      .update(recordData)
      .eq('id', payload.id)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to update product.');
    saved = data as Product;
  } else {
    const { data, error } = await client
      .from('products')
      .insert(recordData)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to create product.');
    saved = data as Product;
  }

  await client.from('product_media').delete().eq('product_id', saved.id);
  if (payload.media_items.length > 0) {
    const { error: mediaErr } = await client.from('product_media').insert(
      payload.media_items.map((m, idx) => ({
        product_id: saved.id,
        media_type: m.media_type,
        storage_path: m.storage_path,
        sort_order: idx,
      }))
    );
    if (mediaErr) throw new Error(mediaErr.message);
  }

  await client.from('admin_audit_logs').insert({
    admin_user_id: userId,
    action: payload.id ? 'product.updated' : 'product.created',
    target_type: 'product',
    target_id: saved.id,
    metadata: { title: saved.title, product_type: saved.product_type },
  });

  return saved;
}

export async function toggleProductPublish(productId: string, nextPublished: boolean): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('products')
    .update({ is_published: nextPublished })
    .eq('id', productId);
  if (error) throw new Error(error.message);
}

export async function deleteProduct(productId: string, userId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('products').delete().eq('id', productId);
  if (error) throw new Error(error.message);

  await client.from('admin_audit_logs').insert({
    admin_user_id: userId,
    action: 'product.deleted',
    target_type: 'product',
    target_id: productId,
    metadata: {},
  });
}

// ---------------------------------------------------------------------------
// ANNOUNCEMENTS
// ---------------------------------------------------------------------------
export async function fetchAdminAnnouncements(): Promise<Announcement[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as Announcement[];
}

export async function saveAnnouncement(
  payload: {
    id?: string;
    title: string;
    description: string;
    image_path: string;
    is_published: boolean;
  },
  userId: string
): Promise<Announcement> {
  const client = requireClient();
  if (!payload.title.trim()) throw new Error('Announcement title is required.');

  const body = {
    title: payload.title.trim(),
    description: payload.description.trim(),
    image_path: payload.image_path || '',
    is_published: payload.is_published,
  };

  let saved: Announcement;
  if (payload.id) {
    const { data, error } = await client
      .from('announcements')
      .update(body)
      .eq('id', payload.id)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to update announcement.');
    saved = data as Announcement;
  } else {
    const { data, error } = await client.from('announcements').insert(body).select().single();
    if (error || !data) throw new Error(error?.message || 'Failed to create announcement.');
    saved = data as Announcement;
  }

  await client.from('admin_audit_logs').insert({
    admin_user_id: userId,
    action: payload.id ? 'announcement.updated' : 'announcement.created',
    target_type: 'announcement',
    target_id: saved.id,
    metadata: { title: saved.title },
  });

  return saved;
}

export async function toggleAnnouncementPublish(
  id: string,
  nextPublished: boolean
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('announcements')
    .update({ is_published: nextPublished })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteAnnouncement(id: string, userId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('announcements').delete().eq('id', id);
  if (error) throw new Error(error.message);

  await client.from('admin_audit_logs').insert({
    admin_user_id: userId,
    action: 'announcement.deleted',
    target_type: 'announcement',
    target_id: id,
    metadata: {},
  });
}

// ---------------------------------------------------------------------------
// SITE CONTENT CMS & OWNER SETTINGS
// ---------------------------------------------------------------------------
export async function upsertSiteContentEntries(
  entries: { content_key: string; content_value: string; content_type?: ContentType }[],
  userId: string
): Promise<void> {
  const client = requireClient();
  const rows = entries.map((e) => ({
    content_key: e.content_key,
    content_value: e.content_value,
    content_type: e.content_type || 'text',
    updated_by: userId,
  }));

  const { error } = await client
    .from('site_content')
    .upsert(rows, { onConflict: 'content_key' });
  if (error) throw new Error(error.message);

  await client.from('admin_audit_logs').insert({
    admin_user_id: userId,
    action: 'site_content.updated',
    target_type: 'site_content',
    target_id: 'batch',
    metadata: { keys: entries.map((e) => e.content_key) },
  });
}

export async function saveSiteContentMap(
  updates: SiteContentMap,
  userId: string,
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
  const client = requireClient();
  const entries = Object.entries(settings).map(([setting_key, setting_value]) => ({
    setting_key,
    setting_value: setting_value.trim(),
  }));

  const { error } = await client
    .from('site_settings')
    .upsert(entries, { onConflict: 'setting_key' });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// ADMIN TEAM & INVITATIONS (OWNER ONLY)
// ---------------------------------------------------------------------------
export async function fetchAdminTeam(): Promise<{
  admins: AdminUser[];
  invitations: AdminInvitation[];
}> {
  const client = requireClient();
  const [adminsRes, invitesRes] = await Promise.all([
    client.from('admins').select('*').order('created_at', { ascending: true }),
    client.from('admin_invitations').select('*').order('created_at', { ascending: false }),
  ]);
  if (adminsRes.error) throw new Error(adminsRes.error.message);

  return {
    admins: (adminsRes.data || []) as AdminUser[],
    invitations: (invitesRes.data || []) as AdminInvitation[],
  };
}

export async function createAdminInvite(email: string): Promise<{
  invitation: AdminInvitation;
  invite_token: string;
}> {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('invite-admin', {
    body: { mode: 'create', email: email.trim().toLowerCase() },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function acceptAdminInvite(params: {
  token: string;
  email: string;
  password: string;
}): Promise<void> {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('invite-admin', {
    body: {
      mode: 'accept',
      token: params.token.trim(),
      email: params.email.trim().toLowerCase(),
      password: params.password,
    },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
}

export async function updateAdminRole(adminId: string, role: AdminRole): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('admins').update({ role }).eq('id', adminId);
  if (error) throw new Error(error.message);
}

export async function removeAdminMember(adminId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('admins').delete().eq('id', adminId);
  if (error) throw new Error(error.message);
}
