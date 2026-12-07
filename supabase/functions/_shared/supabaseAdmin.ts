import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export function getServiceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    throw new Error('Missing Supabase service environment configuration.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyAdminFromRequest(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { error: 'Missing authorization header.', admin: null };
  }
  const token = authHeader.replace('Bearer ', '').trim();
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return { error: 'Invalid or expired session.', admin: null };
  }

  const service = getServiceClient();
  const { data: adminRow, error: adminErr } = await service
    .from('admins')
    .select('id, auth_user_id, email, role')
    .eq('auth_user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    return { error: 'Forbidden: administrator privileges required.', admin: null };
  }

  return { error: null, admin: adminRow, service };
}
