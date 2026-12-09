import crypto from 'node:crypto';
import { getServerEnv, stripWrappingQuotes } from './env';
import { isSecureRequest, jsonResponse, parseCookies, verifyMutationOrigin } from './http';
import { appendTabRow, isSheetsConfigured, readTabRows, updateTabRowByKey } from './sheets';

export const SESSION_COOKIE_NAME = 'cbmerch_admin_session';
const SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 days

let ephemeralFallbackSecret: string | null = null;

export interface SessionAdmin {
  id: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
  invited_by: string | null;
  created_at: string;
}

interface TokenPayload {
  id: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
  exp: number;
}

function getSessionSecret(): string {
  const secret = stripWrappingQuotes(getServerEnv('ADMIN_SESSION_SECRET'));
  if (secret.length >= 16) return secret;
  const pk = getServerEnv('GOOGLE_PRIVATE_KEY').trim();
  if (pk) {
    return crypto.createHash('sha256').update(`cbmerch-session:${pk}`).digest('hex');
  }
  if (!ephemeralFallbackSecret) {
    ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralFallbackSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashInviteToken(token: string): string {
  const secret = stripWrappingQuotes(getServerEnv('ADMIN_INVITE_SECRET')) || getSessionSecret();
  return crypto.createHash('sha256').update(`${secret}:${token}`).digest('hex');
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.exp || decoded.exp * 1000 <= Date.now()) return null;
    if (!decoded.id || !decoded.email || (decoded.role !== 'OWNER' && decoded.role !== 'ADMIN')) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createSessionCookieHeader(req: Request, admin: SessionAdmin): string {
  const token = signToken({
    id: admin.id,
    email: admin.email,
    role: admin.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  });
  if (isSecureRequest(req)) {
    return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; Path=/; Max-Age=${SESSION_TTL_SEC}; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_SEC}; SameSite=Lax`;
}

export function clearSessionCookieHeader(req: Request): string {
  if (isSecureRequest(req)) {
    return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function authenticateAdminCredentials(
  emailInput: string,
  password: string
): Promise<SessionAdmin | null> {
  if (!isSheetsConfigured()) {
    throw new Error('Google Sheets database is not configured.');
  }

  const email = emailInput.trim().toLowerCase();
  const rows = await readTabRows('admins');
  const existing = rows.find((r) => (r.email || '').trim().toLowerCase() === email);

  // Environment-configured Owner credentials always take precedence so rotating env vars works cleanly
  const envOwnerEmail = stripWrappingQuotes(
    getServerEnv('OWNER_EMAIL') || getServerEnv('ADMIN_OWNER_EMAIL')
  ).toLowerCase();
  const envOwnerPassword = getServerEnv('OWNER_PASSWORD') || getServerEnv('ADMIN_OWNER_PASSWORD');
  if (envOwnerEmail && envOwnerPassword && email === envOwnerEmail) {
    const expectedHash = crypto.createHash('sha256').update(envOwnerPassword).digest();
    const actualHash = crypto.createHash('sha256').update(password).digest();
    if (crypto.timingSafeEqual(expectedHash, actualHash)) {
      const now = new Date().toISOString();
      if (existing) {
        if (!verifyPassword(password, existing.password_hash || '') || existing.role !== 'OWNER') {
          await updateTabRowByKey('admins', 'id', existing.id, {
            ...existing,
            role: 'OWNER',
            password_hash: hashPassword(password),
          });
        }
        return {
          id: existing.id,
          email: existing.email,
          role: 'OWNER',
          invited_by: existing.invited_by || null,
          created_at: existing.created_at,
        };
      }

      const newOwner: SessionAdmin = {
        id: crypto.randomUUID(),
        email: envOwnerEmail,
        role: 'OWNER',
        invited_by: null,
        created_at: now,
      };
      await appendTabRow('admins', {
        id: newOwner.id,
        email: newOwner.email,
        password_hash: hashPassword(password),
        role: 'OWNER',
        invited_by: '',
        created_at: now,
      });
      return newOwner;
    }
    return null;
  }

  if (existing && existing.password_hash) {
    if (!verifyPassword(password, existing.password_hash)) {
      return null;
    }
    const role = existing.role === 'OWNER' ? 'OWNER' : 'ADMIN';
    return {
      id: existing.id,
      email: existing.email,
      role,
      invited_by: existing.invited_by || null,
      created_at: existing.created_at,
    };
  }

  return null;
}

export async function getAuthenticatedAdmin(req: Request): Promise<SessionAdmin | null> {
  if (!isSheetsConfigured()) return null;
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const payload = verifyToken(rawToken);
  if (!payload) return null;

  const rows = await readTabRows('admins');
  const row = rows.find(
    (r) => r.id === payload.id && (r.email || '').trim().toLowerCase() === payload.email.toLowerCase()
  );
  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    role: row.role === 'OWNER' ? 'OWNER' : 'ADMIN',
    invited_by: row.invited_by || null,
    created_at: row.created_at,
  };
}

export async function requireAdmin(
  req: Request,
  options: { ownerOnly?: boolean } = {}
): Promise<{ admin: SessionAdmin; errorResponse?: never } | { admin?: never; errorResponse: Response }> {
  if (!isSheetsConfigured()) {
    return {
      errorResponse: jsonResponse({ error: 'Database is not configured on the server.' }, 503),
    };
  }

  if (!verifyMutationOrigin(req)) {
    return {
      errorResponse: jsonResponse({ error: 'Request origin check failed.' }, 403),
    };
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return {
      errorResponse: jsonResponse({ error: 'Authentication required.' }, 401),
    };
  }

  if (options.ownerOnly && admin.role !== 'OWNER') {
    return {
      errorResponse: jsonResponse({ error: 'Owner privileges required.' }, 403),
    };
  }

  return { admin };
}

