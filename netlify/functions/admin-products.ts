import crypto from 'node:crypto';
import { requireAdmin } from './_lib/auth';
import { isValidHttpsUrl, jsonResponse, readJsonBody, sanitizeText } from './_lib/http';
import { appendTabRow, deleteTabRowByKey, readTabRows, updateTabRowByKey } from './_lib/sheets';

const FREE_CATEGORIES = new Set([
  'Twixtor Clips',
  'Anime Twixtors',
  'Sports & Action Twixtors',
  'Cinema & IRL Twixtors',
]);

const PREMIUM_CATEGORIES = new Set([
  'Color Corrections (CCs)',
  'Shake Presets',
  'Effects',
  'Editing Packs',
  'Other Editing Resources',
]);

function isAllowedCategory(productType: 'FREE' | 'PREMIUM', category: string): boolean {
  return productType === 'FREE' ? FREE_CATEGORIES.has(category) : PREMIUM_CATEGORIES.has(category);
}

function parseMediaJson(raw: string) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rowToProduct(r: Record<string, string>) {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    description: r.description || '',
    category: r.category,
    product_type: r.product_type === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    price_inr: Number(r.price_inr) || 0,
    banner_path: r.banner_path || '',
    external_download_url: r.external_download_url || null,
    is_published: r.is_published === 'true',
    created_at: r.created_at,
    updated_at: r.updated_at,
    product_media: parseMediaJson(r.media_json),
  };
}

export default async function handler(req: Request): Promise<Response> {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const typeFilter = url.searchParams.get('type');
      const rows = await readTabRows('products');
      const items = rows
        .map(rowToProduct)
        .filter((p) => !typeFilter || p.product_type === typeFilter)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return jsonResponse({ products: items });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        title?: string;
        slug?: string;
        description?: string;
        category?: string;
        product_type?: string;
        price_inr?: number;
        banner_path?: string;
        external_download_url?: string;
        is_published?: boolean;
        media_items?: { media_type: 'image' | 'video'; storage_path: string; sort_order: number }[];
      }>(req);

      const title = sanitizeText(body.title, 180);
      const slug = sanitizeText(body.slug, 180).toLowerCase();
      const description = sanitizeText(body.description, 4000);
      const category = sanitizeText(body.category, 80);
      const productType = body.product_type === 'PREMIUM' ? 'PREMIUM' : 'FREE';
      const priceInr = productType === 'FREE' ? 0 : Math.round(Number(body.price_inr) || 0);
      const bannerPath = sanitizeText(body.banner_path, 1000);
      const externalUrl = productType === 'FREE' ? sanitizeText(body.external_download_url, 1500) : '';
      const isPublished = body.is_published !== false;

      if (!title || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return jsonResponse({ error: 'Valid title and URL slug are required.' }, 400);
      }
      if (!category || !isAllowedCategory(productType, category)) {
        return jsonResponse({ error: 'Invalid category selected for this resource type.' }, 400);
      }
      if (productType === 'FREE' && !isValidHttpsUrl(externalUrl)) {
        return jsonResponse({ error: 'Free Twixtors require a valid HTTPS download link.' }, 400);
      }
      if (productType === 'PREMIUM' && priceInr <= 0) {
        return jsonResponse({ error: 'Premium resources must have a positive INR price.' }, 400);
      }
      if (bannerPath && !isValidHttpsUrl(bannerPath)) {
        return jsonResponse({ error: 'Banner image must be an HTTPS URL.' }, 400);
      }

      const rawMedia = Array.isArray(body.media_items) ? body.media_items : [];
      for (const m of rawMedia) {
        if (m && m.storage_path && !isValidHttpsUrl(m.storage_path)) {
          return jsonResponse({ error: 'All preview media URLs must start with https://' }, 400);
        }
      }

      const existing = await readTabRows('products');
      if (existing.some((r) => r.slug === slug)) {
        return jsonResponse({ error: 'A resource with this URL slug already exists.' }, 409);
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const cleanMedia = rawMedia
        .filter((m) => m && isValidHttpsUrl(m.storage_path || ''))
        .map((m, idx) => ({
          id: crypto.randomUUID(),
          product_id: id,
          media_type: m.media_type === 'video' ? 'video' : 'image',
          storage_path: sanitizeText(m.storage_path, 1500),
          sort_order: idx,
        }));

      const row = {
        id,
        title,
        slug,
        description,
        category,
        product_type: productType,
        price_inr: String(priceInr),
        banner_path: bannerPath,
        external_download_url: externalUrl,
        media_json: JSON.stringify(cleanMedia),
        is_published: isPublished ? 'true' : 'false',
        created_at: now,
        updated_at: now,
      };

      await appendTabRow('products', row);
      return jsonResponse({ product: rowToProduct(row) }, 201);
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody<{
        id?: string;
        toggleOnly?: boolean;
        is_published?: boolean;
        title?: string;
        slug?: string;
        description?: string;
        category?: string;
        product_type?: string;
        price_inr?: number;
        banner_path?: string;
        external_download_url?: string;
        media_items?: { media_type: 'image' | 'video'; storage_path: string; sort_order: number }[];
      }>(req);

      const id = sanitizeText(body.id, 100);
      if (!id) {
        return jsonResponse({ error: 'Product ID is required.' }, 400);
      }

      const rows = await readTabRows('products');
      const current = rows.find((r) => r.id === id);
      if (!current) {
        return jsonResponse({ error: 'Resource not found.' }, 404);
      }

      const now = new Date().toISOString();
      if (body.toggleOnly) {
        const updated = {
          ...current,
          is_published: body.is_published ? 'true' : 'false',
          updated_at: now,
        };
        await updateTabRowByKey('products', 'id', id, updated);
        return jsonResponse({ product: rowToProduct(updated) });
      }

      const title = sanitizeText(body.title, 180);
      const slug = sanitizeText(body.slug, 180).toLowerCase();
      const description = sanitizeText(body.description, 4000);
      const category = sanitizeText(body.category, 80);
      const productType = body.product_type === 'PREMIUM' ? 'PREMIUM' : 'FREE';
      const priceInr = productType === 'FREE' ? 0 : Math.round(Number(body.price_inr) || 0);
      const bannerPath = sanitizeText(body.banner_path, 1000);
      const externalUrl = productType === 'FREE' ? sanitizeText(body.external_download_url, 1500) : '';
      const isPublished = body.is_published !== false;

      if (!title || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return jsonResponse({ error: 'Valid title and URL slug are required.' }, 400);
      }
      if (!category || !isAllowedCategory(productType, category)) {
        return jsonResponse({ error: 'Invalid category selected for this resource type.' }, 400);
      }
      if (productType === 'FREE' && !isValidHttpsUrl(externalUrl)) {
        return jsonResponse({ error: 'Free Twixtors require a valid HTTPS download link.' }, 400);
      }
      if (productType === 'PREMIUM' && priceInr <= 0) {
        return jsonResponse({ error: 'Premium resources must have a positive INR price.' }, 400);
      }
      if (bannerPath && !isValidHttpsUrl(bannerPath)) {
        return jsonResponse({ error: 'Banner image must be an HTTPS URL.' }, 400);
      }

      const rawMedia = Array.isArray(body.media_items) ? body.media_items : [];
      for (const m of rawMedia) {
        if (m && m.storage_path && !isValidHttpsUrl(m.storage_path)) {
          return jsonResponse({ error: 'All preview media URLs must start with https://' }, 400);
        }
      }

      if (rows.some((r) => r.slug === slug && r.id !== id)) {
        return jsonResponse({ error: 'Another resource already uses this URL slug.' }, 409);
      }

      const cleanMedia = rawMedia
        .filter((m) => m && isValidHttpsUrl(m.storage_path || ''))
        .map((m, idx) => ({
          id: crypto.randomUUID(),
          product_id: id,
          media_type: m.media_type === 'video' ? 'video' : 'image',
          storage_path: sanitizeText(m.storage_path, 1500),
          sort_order: idx,
        }));

      const updated = {
        ...current,
        title,
        slug,
        description,
        category,
        product_type: productType,
        price_inr: String(priceInr),
        banner_path: bannerPath,
        external_download_url: externalUrl,
        media_json: JSON.stringify(cleanMedia),
        is_published: isPublished ? 'true' : 'false',
        updated_at: now,
      };

      await updateTabRowByKey('products', 'id', id, updated);
      return jsonResponse({ product: rowToProduct(updated) });
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url);
      const id = sanitizeText(url.searchParams.get('id'), 100);
      if (!id) {
        return jsonResponse({ error: 'Product ID is required.' }, 400);
      }
      const deleted = await deleteTabRowByKey('products', 'id', id);
      if (!deleted) {
        return jsonResponse({ error: 'Resource not found.' }, 404);
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    console.error('admin-products error:', err);
    return jsonResponse({ error: 'Product operation failed.' }, 500);
  }
}

export const config = {
  path: '/api/admin-products',
};
