import crypto from 'node:crypto';
import {
  authenticateAdminCredentials,
  clearSessionCookieHeader,
  createSessionCookieHeader,
  getAuthenticatedAdmin,
  hashInviteToken,
  hashPassword,
} from './_lib/auth';
import { jsonResponse, readJsonBody, sanitizeText, verifyMutationOrigin } from './_lib/http';
import {
  appendTabRow,
  getSheetsDiagnostics,
  isSheetsConfigured,
  readTabRows,
  updateTabRowByKey,
} from './_lib/sheets';

export default async function handler(req: Request): Promise<Response> {
  const configured = isSheetsConfigured();

  if (req.method === 'GET') {
    if (!configured) {
      const diagnostics = getSheetsDiagnostics();
      console.warn('admin-auth Google Sheets config diagnostics:', JSON.stringify(diagnostics));
      return jsonResponse({
        configured: false,
        authenticated: false,
        admin: null,
        diagnostics,
      });
    }
    try {
      const admin = await getAuthenticatedAdmin(req);
      return jsonResponse({
        configured: true,
        authenticated: Boolean(admin),
        admin,
      });
    } catch (err) {
      console.error('admin-auth GET error:', err);
      return jsonResponse({ configured: true, authenticated: false, admin: null });
    }
  }

  if (!verifyMutationOrigin(req)) {
    return jsonResponse({ error: 'Request origin check failed.' }, 403);
  }

  if (req.method === 'DELETE') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': clearSessionCookieHeader(req) }
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  if (!configured) {
    return jsonResponse({ error: 'Database is not configured on the server.' }, 503);
  }

  const body = await readJsonBody<{
    action?: string;
    email?: string;
    password?: string;
    token?: string;
  }>(req);

  const action = sanitizeText(body.action, 40) || 'login';
  const email = sanitizeText(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (action === 'login') {
    if (!email || !password) {
      return jsonResponse({ error: 'Email and password are required.' }, 400);
    }

    try {
      const admin = await authenticateAdminCredentials(email, password);
      if (!admin) {
        return jsonResponse({ error: 'Invalid email or password.' }, 401);
      }

      return jsonResponse(
        { authenticated: true, admin },
        200,
        { 'Set-Cookie': createSessionCookieHeader(req, admin) }
      );
    } catch (err) {
      console.error('admin-auth login error:', err);
      return jsonResponse({ error: 'Unable to sign in right now.' }, 500);
    }
  }

  if (action === 'accept-invite' || action === 'accept_invite') {
    const token = sanitizeText(body.token, 200);
    if (!email || !token || password.length < 10) {
      return jsonResponse(
        { error: 'Invited email, valid token, and a password of 10+ characters are required.' },
        400
      );
    }

    try {
      const [invitations, admins] = await Promise.all([
        readTabRows('admin_invitations'),
        readTabRows('admins'),
      ]);

      if (admins.some((a) => (a.email || '').trim().toLowerCase() === email)) {
        return jsonResponse({ error: 'An administrator account already exists for this email.' }, 409);
      }

      const tokenHash = hashInviteToken(token);
      const matchingInvite = invitations.find(
        (inv) =>
          (inv.email || '').trim().toLowerCase() === email &&
          inv.invitation_token_hash === tokenHash &&
          !inv.accepted_at &&
          new Date(inv.expires_at).getTime() > Date.now()
      );

      if (!matchingInvite) {
        return jsonResponse({ error: 'Invalid, used, or expired administrator invitation.' }, 400);
      }

      const now = new Date().toISOString();
      const newAdminId = crypto.randomUUID();
      await appendTabRow('admins', {
        id: newAdminId,
        email,
        password_hash: hashPassword(password),
        role: 'ADMIN',
        invited_by: matchingInvite.invited_by || '',
        created_at: now,
      });

      await updateTabRowByKey('admin_invitations', 'id', matchingInvite.id, {
        ...matchingInvite,
        accepted_at: now,
      });

      return jsonResponse({ ok: true });
    } catch (err) {
      console.error('admin-auth accept-invite error:', err);
      return jsonResponse({ error: 'Unable to activate administrator account.' }, 500);
    }
  }

  return jsonResponse({ error: 'Unsupported action.' }, 400);
}

export const config = {
  path: '/api/admin-auth',
};
