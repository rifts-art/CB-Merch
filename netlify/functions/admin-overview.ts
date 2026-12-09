import { requireAdmin } from './_lib/auth';
import { jsonResponse } from './_lib/http';
import { readTabRows } from './_lib/sheets';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [products, announcements, admins] = await Promise.all([
      readTabRows('products'),
      readTabRows('announcements'),
      readTabRows('admins'),
    ]);

    return jsonResponse({
      totalProducts: products.length,
      publishedProducts: products.filter((p) => p.is_published === 'true').length,
      freeTwixtors: products.filter((p) => p.product_type !== 'PREMIUM').length,
      premiumResources: products.filter((p) => p.product_type === 'PREMIUM').length,
      totalAnnouncements: announcements.length,
      publishedAnnouncements: announcements.filter((a) => a.is_published === 'true').length,
      totalAdmins: admins.length,
    });
  } catch (err) {
    console.error('admin-overview error:', err);
    return jsonResponse({ error: 'Unable to load overview statistics.' }, 500);
  }
}

export const config = {
  path: '/api/admin-overview',
};
