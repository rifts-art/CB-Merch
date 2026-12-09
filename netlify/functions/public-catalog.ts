import { jsonResponse } from './_lib/http';
import { isSheetsConfigured, readTabRows } from './_lib/sheets';

function parseMediaJson(raw: string): { id: string; product_id: string; media_type: 'image' | 'video'; storage_path: string; sort_order: number }[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  if (!isSheetsConfigured()) {
    return jsonResponse({
      configured: false,
      products: [],
      announcements: [],
      content: {},
      settings: {},
    });
  }

  try {
    const [productRows, announcementRows, contentRows, settingRows] = await Promise.all([
      readTabRows('products'),
      readTabRows('announcements'),
      readTabRows('site_content'),
      readTabRows('site_settings'),
    ]);

    const products = productRows
      .filter((r) => r.is_published === 'true')
      .map((r) => {
        const productType = r.product_type === 'PREMIUM' ? 'PREMIUM' : 'FREE';
        return {
          id: r.id,
          title: r.title,
          slug: r.slug,
          description: r.description || '',
          category: r.category,
          product_type: productType,
          price_inr: Number(r.price_inr) || 0,
          banner_path: r.banner_path || '',
          // Never expose download links for PREMIUM products in public responses
          external_download_url: productType === 'FREE' ? r.external_download_url || null : null,
          is_published: true,
          created_at: r.created_at,
          updated_at: r.updated_at,
          product_media: parseMediaJson(r.media_json),
        };
      });

    const announcements = announcementRows
      .filter((r) => r.is_published === 'true')
      .map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description || '',
        image_path: r.image_path || '',
        is_published: true,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));

    const content: Record<string, string> = {};
    for (const row of contentRows) {
      if (row.content_key) content[row.content_key] = row.content_value ?? '';
    }

    const PUBLIC_SETTING_KEYS = new Set([
      'site_title',
      'site_tagline',
      'contact_destination_url',
      'contact_button_label',
      'contact_discord_handle',
      'contact_email',
      'support_hours',
      'maintenance_message',
    ]);
    const settings: Record<string, string> = {};
    for (const row of settingRows) {
      if (row.setting_key && PUBLIC_SETTING_KEYS.has(row.setting_key)) {
        settings[row.setting_key] = row.setting_value ?? '';
      }
    }

    return new Response(
      JSON.stringify({
        configured: true,
        products,
        announcements,
        content,
        settings,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
        },
      }
    );
  } catch (err) {
    console.error('public-catalog error:', err);
    return jsonResponse({ error: 'Unable to load resources right now.' }, 500);
  }
}

export const config = {
  path: '/api/public-catalog',
};
