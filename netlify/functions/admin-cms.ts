import { requireAdmin } from './_lib/auth';
import { isValidDestinationUrl, isValidHttpsUrl, jsonResponse, readJsonBody, sanitizeText } from './_lib/http';
import { upsertTabRowsByKey } from './_lib/sheets';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'PUT') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const body = await readJsonBody<{
    kind?: 'content' | 'settings';
    entries?: { content_key: string; content_value: string; content_type?: string }[];
    settings?: Record<string, string>;
  }>(req);

  const kind = body.kind === 'settings' ? 'settings' : 'content';
  const auth = await requireAdmin(req, { ownerOnly: kind === 'settings' });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const now = new Date().toISOString();

    if (kind === 'settings') {
      const settingsObj = body.settings || {};
      const destUrl = sanitizeText(settingsObj.contact_destination_url, 1000);
      if (destUrl && !isValidDestinationUrl(destUrl)) {
        return jsonResponse(
          { error: 'Contact destination URL must start with https://, mailto:, or /.' },
          400
        );
      }

      const entries = Object.entries(settingsObj).map(([setting_key, setting_value]) => ({
        setting_key: sanitizeText(setting_key, 100),
        setting_value: sanitizeText(setting_value, 2000),
        updated_at: now,
      }));

      if (entries.length > 0) {
        await upsertTabRowsByKey('site_settings', 'setting_key', entries);
      }
      return jsonResponse({ ok: true });
    }

    const rawEntries = Array.isArray(body.entries) ? body.entries : [];
    const rows = rawEntries
      .filter((e) => e && typeof e.content_key === 'string' && e.content_key.trim().length > 0)
      .map((e) => {
        const key = sanitizeText(e.content_key, 100);
        const type = e.content_type === 'image' || e.content_type === 'url' || e.content_type === 'boolean'
          ? e.content_type
          : 'text';
        const val = sanitizeText(e.content_value, 4000);
        if (type === 'image' && val && !isValidHttpsUrl(val)) {
          throw new Error(`Image field "${key}" must use an HTTPS URL.`);
        }
        if (type === 'url' && val && !isValidDestinationUrl(val)) {
          throw new Error(`URL field "${key}" must start with https://, mailto:, or /.`);
        }
        return {
          content_key: key,
          content_value: val,
          content_type: type,
          updated_at: now,
          updated_by: auth.admin.email,
        };
      });

    if (rows.length > 0) {
      await upsertTabRowsByKey('site_content', 'content_key', rows);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('admin-cms error:', err);
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unable to save CMS updates.' },
      400
    );
  }
}

export const config = {
  path: '/api/admin-cms',
};
