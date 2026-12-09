import crypto from 'node:crypto';
import { hashInviteToken, requireAdmin } from './_lib/auth';
import { jsonResponse, readJsonBody, sanitizeText } from './_lib/http';
import { appendTabRow, deleteTabRowByKey, readTabRows, updateTabRowByKey } from './_lib/sheets';

export default async function handler(req: Request): Promise<Response> {
  const auth = await requireAdmin(req, { ownerOnly: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (req.method === 'GET') {
      const [adminRows, inviteRows] = await Promise.all([
        readTabRows('admins'),
        readTabRows('admin_invitations'),
      ]);

      const admins = adminRows
        .map((r) => ({
          id: r.id,
          auth_user_id: r.id,
          email: r.email,
          role: r.role === 'OWNER' ? 'OWNER' : 'ADMIN',
          invited_by: r.invited_by || null,
          created_at: r.created_at,
        }))
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      const invitations = inviteRows
        .map((r) => ({
          id: r.id,
          email: r.email,
          role: 'ADMIN' as const,
          expires_at: r.expires_at,
          accepted_at: r.accepted_at || null,
          invited_by: r.invited_by,
          created_at: r.created_at,
        }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      return jsonResponse({ admins, invitations });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{ email?: string }>(req);
      const email = sanitizeText(body.email, 254).toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ error: 'A valid email address is required.' }, 400);
      }

      const existingAdmins = await readTabRows('admins');
      if (existingAdmins.some((a) => (a.email || '').trim().toLowerCase() === email)) {
        return jsonResponse({ error: 'This user is already an administrator.' }, 409);
      }

      const rawToken = crypto.randomBytes(24).toString('hex');
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
      const inviteId = crypto.randomUUID();

      await appendTabRow('admin_invitations', {
        id: inviteId,
        email,
        role: 'ADMIN',
        invitation_token_hash: hashInviteToken(rawToken),
        expires_at: expiresAt,
        accepted_at: '',
        invited_by: auth.admin.email,
        created_at: now.toISOString(),
      });

      return jsonResponse(
        {
          invitation: {
            id: inviteId,
            email,
            role: 'ADMIN',
            expires_at: expiresAt,
            accepted_at: null,
            invited_by: auth.admin.email,
            created_at: now.toISOString(),
          },
          invite_token: rawToken,
        },
        201
      );
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody<{ id?: string; role?: string }>(req);
      const id = sanitizeText(body.id, 100);
      const role = body.role === 'OWNER' ? 'OWNER' : 'ADMIN';

      if (!id) {
        return jsonResponse({ error: 'Admin ID is required.' }, 400);
      }
      if (id === auth.admin.id) {
        return jsonResponse({ error: 'You cannot change your own role.' }, 400);
      }

      const admins = await readTabRows('admins');
      const target = admins.find((a) => a.id === id);
      if (!target) {
        return jsonResponse({ error: 'Administrator not found.' }, 404);
      }

      await updateTabRowByKey('admins', 'id', id, { ...target, role });
      return jsonResponse({ ok: true });
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url);
      const id = sanitizeText(url.searchParams.get('id'), 100);
      if (!id) {
        return jsonResponse({ error: 'Admin ID is required.' }, 400);
      }
      if (id === auth.admin.id) {
        return jsonResponse({ error: 'You cannot remove your own account.' }, 400);
      }

      const deleted = await deleteTabRowByKey('admins', 'id', id);
      if (!deleted) {
        return jsonResponse({ error: 'Administrator not found.' }, 404);
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    console.error('admin-team error:', err);
    return jsonResponse({ error: 'Admin team operation failed.' }, 500);
  }
}

export const config = {
  path: '/api/admin-team',
};
