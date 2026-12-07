import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { generateSecureToken, sanitizeText } from '../_shared/crypto.ts';
import { getServiceClient, verifyAdminFromRequest } from '../_shared/supabaseAdmin.ts';

async function hashInviteToken(token: string): Promise<string> {
  const secret =
    Deno.env.get('ADMIN_INVITE_SECRET') ||
    Deno.env.get('ORDER_TOKEN_SECRET') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.slice(0, 32) ||
    'cbmerch-invite';
  const data = new TextEncoder().encode(`${secret}:${token}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const body = await req.json();
    const mode = sanitizeText(body.mode || 'create', 20);

    // Mode 1: OWNER creates an invitation
    if (mode === 'create') {
      const auth = await verifyAdminFromRequest(req);
      if (auth.error || !auth.admin || !auth.service) {
        return jsonResponse({ error: auth.error || 'Unauthorized' }, 403);
      }
      if (auth.admin.role !== 'OWNER') {
        return jsonResponse({ error: 'Only the Owner can invite administrators.' }, 403);
      }

      const email = sanitizeText(body.email, 160).toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ error: 'Valid administrator email is required.' }, 400);
      }

      const { data: existingAdmin } = await auth.service
        .from('admins')
        .select('id')
        .ilike('email', email)
        .maybeSingle();

      if (existingAdmin) {
        return jsonResponse({ error: 'An administrator with this email already exists.' }, 409);
      }

      const rawToken = generateSecureToken(24);
      const tokenHash = await hashInviteToken(rawToken);
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      const { data: invite, error: invErr } = await auth.service
        .from('admin_invitations')
        .insert({
          email,
          role: 'ADMIN',
          invitation_token_hash: tokenHash,
          expires_at: expiresAt,
          invited_by: auth.admin.auth_user_id,
        })
        .select('id, email, role, expires_at, created_at')
        .single();

      if (invErr || !invite) {
        return jsonResponse({ error: 'Failed to create administrator invitation.' }, 500);
      }

      await auth.service.from('admin_audit_logs').insert({
        admin_user_id: auth.admin.auth_user_id,
        action: 'admin.invite_created',
        target_type: 'admin_invitation',
        target_id: invite.id,
        metadata: { invited_email: email },
      });

      return jsonResponse({ invitation: invite, invite_token: rawToken }, 201);
    }

    // Mode 2: Invited user accepts invitation and creates password
    if (mode === 'accept') {
      const token = sanitizeText(body.token, 128);
      const email = sanitizeText(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';

      if (!token || !email || password.length < 10) {
        return jsonResponse(
          { error: 'Valid token, email, and password (minimum 10 characters) are required.' },
          400
        );
      }

      const service = getServiceClient();
      const tokenHash = await hashInviteToken(token);

      const { data: invite, error: invErr } = await service
        .from('admin_invitations')
        .select('*')
        .eq('invitation_token_hash', tokenHash)
        .ilike('email', email)
        .is('accepted_at', null)
        .maybeSingle();

      if (invErr || !invite) {
        return jsonResponse({ error: 'Invalid or already used invitation.' }, 404);
      }

      if (new Date(invite.expires_at) <= new Date()) {
        return jsonResponse({ error: 'This administrator invitation has expired.' }, 410);
      }

      const { data: createdUser, error: userErr } = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (userErr || !createdUser.user) {
        return jsonResponse(
          { error: userErr?.message || 'Unable to provision administrator account.' },
          400
        );
      }

      const { error: adminInsertErr } = await service.from('admins').insert({
        auth_user_id: createdUser.user.id,
        email,
        role: 'ADMIN',
        invited_by: invite.invited_by,
      });

      if (adminInsertErr) {
        await service.auth.admin.deleteUser(createdUser.user.id);
        return jsonResponse({ error: 'Failed to assign administrator role.' }, 500);
      }

      await service
        .from('admin_invitations')
        .update({ accepted_at: new Date().toISOString() })
        .eq('id', invite.id);

      await service.from('admin_audit_logs').insert({
        admin_user_id: createdUser.user.id,
        action: 'admin.invite_accepted',
        target_type: 'admin',
        target_id: createdUser.user.id,
        metadata: { email },
      });

      return jsonResponse({ message: 'Administrator account activated. You may now sign in.' }, 201);
    }

    return jsonResponse({ error: 'Unsupported mode.' }, 400);
  } catch (err) {
    console.error('invite-admin error:', err);
    return jsonResponse({ error: 'Failed to process administrator invitation.' }, 500);
  }
});
