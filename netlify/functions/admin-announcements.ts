import crypto from 'node:crypto';
import { requireAdmin } from './_lib/auth';
import { isValidHttpsUrl, jsonResponse, readJsonBody, sanitizeText } from './_lib/http';
import { appendTabRow, deleteTabRowByKey, readTabRows, updateTabRowByKey } from './_lib/sheets';

function rowToAnnouncement(r: Record<string, string>) {
  return {
    id: r.id,
    title: r.title,
    description: r.description || '',
    image_path: r.image_path || '',
    is_published: r.is_published === 'true',
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export default async function handler(req: Request): Promise<Response> {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (req.method === 'GET') {
      const rows = await readTabRows('announcements');
      const announcements = rows
        .map(rowToAnnouncement)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return jsonResponse({ announcements });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        title?: string;
        description?: string;
        image_path?: string;
        is_published?: boolean;
      }>(req);

      const title = sanitizeText(body.title, 200);
      const description = sanitizeText(body.description, 4000);
      const imagePath = sanitizeText(body.image_path, 1500);
      if (!title) {
        return jsonResponse({ error: 'Announcement title is required.' }, 400);
      }
      if (imagePath && !isValidHttpsUrl(imagePath)) {
        return jsonResponse({ error: 'Announcement image must be an HTTPS URL.' }, 400);
      }

      const now = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        title,
        description,
        image_path: imagePath,
        is_published: body.is_published !== false ? 'true' : 'false',
        created_at: now,
        updated_at: now,
      };

      await appendTabRow('announcements', row);
      return jsonResponse({ announcement: rowToAnnouncement(row) }, 201);
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody<{
        id?: string;
        toggleOnly?: boolean;
        title?: string;
        description?: string;
        image_path?: string;
        is_published?: boolean;
      }>(req);

      const id = sanitizeText(body.id, 100);
      if (!id) {
        return jsonResponse({ error: 'Announcement ID is required.' }, 400);
      }

      const rows = await readTabRows('announcements');
      const current = rows.find((r) => r.id === id);
      if (!current) {
        return jsonResponse({ error: 'Announcement not found.' }, 404);
      }

      const now = new Date().toISOString();
      if (body.toggleOnly) {
        const updated = {
          ...current,
          is_published: body.is_published ? 'true' : 'false',
          updated_at: now,
        };
        await updateTabRowByKey('announcements', 'id', id, updated);
        return jsonResponse({ announcement: rowToAnnouncement(updated) });
      }

      const title = sanitizeText(body.title, 200);
      const description = sanitizeText(body.description, 4000);
      const imagePath = sanitizeText(body.image_path, 1500);
      if (!title) {
        return jsonResponse({ error: 'Announcement title is required.' }, 400);
      }
      if (imagePath && !isValidHttpsUrl(imagePath)) {
        return jsonResponse({ error: 'Announcement image must be an HTTPS URL.' }, 400);
      }

      const updated = {
        ...current,
        title,
        description,
        image_path: imagePath,
        is_published: body.is_published !== false ? 'true' : 'false',
        updated_at: now,
      };
      await updateTabRowByKey('announcements', 'id', id, updated);
      return jsonResponse({ announcement: rowToAnnouncement(updated) });
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url);
      const id = sanitizeText(url.searchParams.get('id'), 100);
      if (!id) {
        return jsonResponse({ error: 'Announcement ID is required.' }, 400);
      }
      const deleted = await deleteTabRowByKey('announcements', 'id', id);
      if (!deleted) {
        return jsonResponse({ error: 'Announcement not found.' }, 404);
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    console.error('admin-announcements error:', err);
    return jsonResponse({ error: 'Announcement operation failed.' }, 500);
  }
}

export const config = {
  path: '/api/admin-announcements',
};
