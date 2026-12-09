import crypto from 'node:crypto';
import { requireAdmin } from './_lib/auth';
import { isValidHttpsUrl, jsonResponse, readJsonBody, sanitizeText } from './_lib/http';
import { appendTabRow, deleteTabRowByKey, readTabRows } from './_lib/sheets';

export default async function handler(req: Request): Promise<Response> {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (req.method === 'GET') {
      const rows = await readTabRows('media_library');
      const items = rows
        .map((r) => ({
          id: r.id,
          label: r.label || r.url,
          url: r.url,
          media_type: r.media_type === 'video' ? ('video' as const) : ('image' as const),
          folder: r.folder || 'site-media',
          created_at: r.created_at,
        }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      return jsonResponse({ items });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        label?: string;
        url?: string;
        media_type?: 'image' | 'video';
        folder?: string;
      }>(req);

      const url = sanitizeText(body.url, 1500);
      if (!isValidHttpsUrl(url)) {
        return jsonResponse({ error: 'Media URL must start with https://' }, 400);
      }

      const label = sanitizeText(body.label, 120) || url.split('/').pop() || 'Media Asset';
      const mediaType = body.media_type === 'video' ? 'video' : 'image';
      const folder = sanitizeText(body.folder, 40) || 'site-media';
      const row = {
        id: crypto.randomUUID(),
        label,
        url,
        media_type: mediaType,
        folder,
        created_at: new Date().toISOString(),
      };

      await appendTabRow('media_library', row);
      return jsonResponse({ item: row }, 201);
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url);
      const id = sanitizeText(url.searchParams.get('id'), 100);
      if (!id) {
        return jsonResponse({ error: 'Media item ID is required.' }, 400);
      }
      const deleted = await deleteTabRowByKey('media_library', 'id', id);
      if (!deleted) {
        return jsonResponse({ error: 'Media item not found.' }, 404);
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    console.error('admin-media error:', err);
    return jsonResponse({ error: 'Media operation failed.' }, 500);
  }
}

export const config = {
  path: '/api/admin-media',
};

