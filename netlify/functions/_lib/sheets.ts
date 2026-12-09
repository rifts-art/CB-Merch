import crypto from 'node:crypto';
import { getServerEnv, hasServerEnv, stripWrappingQuotes } from './env';

export interface SheetRow {
  [key: string]: string;
}

export const TAB_HEADERS: Record<string, string[]> = {
  products: [
    'id',
    'title',
    'slug',
    'description',
    'category',
    'product_type',
    'price_inr',
    'banner_path',
    'external_download_url',
    'media_json',
    'is_published',
    'created_at',
    'updated_at',
  ],
  announcements: [
    'id',
    'title',
    'description',
    'image_path',
    'is_published',
    'created_at',
    'updated_at',
  ],
  site_content: [
    'content_key',
    'content_value',
    'content_type',
    'updated_at',
    'updated_by',
  ],
  site_settings: [
    'setting_key',
    'setting_value',
    'updated_at',
  ],
  admins: [
    'id',
    'email',
    'password_hash',
    'role',
    'invited_by',
    'created_at',
  ],
  admin_invitations: [
    'id',
    'email',
    'role',
    'invitation_token_hash',
    'expires_at',
    'accepted_at',
    'invited_by',
    'created_at',
  ],
  media_library: [
    'id',
    'label',
    'url',
    'media_type',
    'folder',
    'created_at',
  ],
};

const PEM_KEY_PATTERN =
  /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/;

function normalizeSpreadsheetId(raw: string): string {
  const cleaned = stripWrappingQuotes(raw);
  if (!cleaned) return '';
  const urlMatch = cleaned.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return urlMatch ? urlMatch[1] : cleaned;
}

function normalizePemBody(raw: string): string {
  let candidate = stripWrappingQuotes(raw);
  if (!candidate) return '';

  // Support JSON-escaped strings or raw newline variants (\n, \\n, \r\n, \r)
  candidate = candidate
    .replace(/\\\\r\\\\n/g, '\n')
    .replace(/\\\\n/g, '\n')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  // Support Base64-encoded PEM strings or raw PKCS#8 DER base64 stored without PEM headers
  if (!PEM_KEY_PATTERN.test(candidate) && /^[A-Za-z0-9+/=\s]+$/.test(candidate) && candidate.length > 64) {
    const compactBase64 = candidate.replace(/\s+/g, '');
    try {
      const decoded = Buffer.from(compactBase64, 'base64').toString('utf8').trim();
      const decodedNormalized = decoded
        .replace(/\\n/g, '\n')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .trim();
      if (PEM_KEY_PATTERN.test(decodedNormalized)) {
        candidate = decodedNormalized;
      }
    } catch {
      // Ignore invalid UTF-8 base64
    }

    if (!PEM_KEY_PATTERN.test(candidate)) {
      try {
        const keyObject = crypto.createPrivateKey({
          key: Buffer.from(compactBase64, 'base64'),
          format: 'der',
          type: 'pkcs8',
        });
        const exportedPem = keyObject.export({ type: 'pkcs8', format: 'pem' }).toString().trim();
        if (PEM_KEY_PATTERN.test(exportedPem)) {
          candidate = exportedPem;
        }
      } catch {
        // Ignore if not valid PKCS#8 DER base64
      }
    }
  }

  const pemMatch = candidate.match(PEM_KEY_PATTERN);
  if (!pemMatch) return '';

  const label = pemMatch[1];
  const bodyNoSpaces = pemMatch[2].replace(/\s+/g, '');
  if (!bodyNoSpaces) return '';

  const wrappedLines = bodyNoSpaces.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${wrappedLines.join('\n')}\n-----END ${label}-----\n`;
}

function extractServiceAccountFields(rawKeyInput: string): {
  privateKey: string;
  clientEmailFromJson: string;
} {
  let trimmed = stripWrappingQuotes(rawKeyInput);
  if (!trimmed) {
    return { privateKey: '', clientEmailFromJson: '' };
  }

  // Handle full Service Account JSON pasted into GOOGLE_PRIVATE_KEY
  if (trimmed.startsWith('{') || trimmed.includes('"private_key"')) {
    try {
      const parsed = JSON.parse(trimmed) as { private_key?: string; client_email?: string };
      return {
        privateKey: typeof parsed.private_key === 'string' ? normalizePemBody(parsed.private_key) : '',
        clientEmailFromJson: typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '',
      };
    } catch {
      // Try unescaping quotes once if double-serialized JSON was pasted
      try {
        const unescaped = trimmed.replace(/\\"/g, '"');
        const parsed = JSON.parse(unescaped) as { private_key?: string; client_email?: string };
        return {
          privateKey: typeof parsed.private_key === 'string' ? normalizePemBody(parsed.private_key) : '',
          clientEmailFromJson: typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '',
        };
      } catch {
        // Fall through to PEM normalization
      }
    }
  }

  return {
    privateKey: normalizePemBody(trimmed),
    clientEmailFromJson: '',
  };
}

function getSheetsConfig() {
  const spreadsheetId = normalizeSpreadsheetId(getServerEnv('GOOGLE_SHEET_ID'));
  const rawEmail = stripWrappingQuotes(getServerEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL'));
  const rawKey = getServerEnv('GOOGLE_PRIVATE_KEY');

  const { privateKey, clientEmailFromJson } = extractServiceAccountFields(rawKey);
  const clientEmail = rawEmail || clientEmailFromJson;

  return {
    configured: Boolean(spreadsheetId && clientEmail && PEM_KEY_PATTERN.test(privateKey)),
    spreadsheetId,
    clientEmail,
    privateKey,
  };
}

export interface SheetsEnvDiagnostics {
  GOOGLE_SHEET_ID: {
    exists: boolean;
    nonEmpty: boolean;
  };
  GOOGLE_SERVICE_ACCOUNT_EMAIL: {
    exists: boolean;
    nonEmpty: boolean;
  };
  GOOGLE_PRIVATE_KEY: {
    exists: boolean;
    nonEmpty: boolean;
    hasBeginPrivateKey: boolean;
    hasEndPrivateKey: boolean;
    validPemStructure: boolean;
  };
}

export function getSheetsDiagnostics(): SheetsEnvDiagnostics {
  const sheetIdExists = hasServerEnv('GOOGLE_SHEET_ID');
  const emailExists = hasServerEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const keyExists = hasServerEnv('GOOGLE_PRIVATE_KEY');

  const rawSheetId = getServerEnv('GOOGLE_SHEET_ID');
  const rawEmail = getServerEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const rawKey = getServerEnv('GOOGLE_PRIVATE_KEY');

  const normalizedId = normalizeSpreadsheetId(rawSheetId);
  const normalizedEmail = stripWrappingQuotes(rawEmail);
  const { privateKey, clientEmailFromJson } = extractServiceAccountFields(rawKey);

  // Inspect normalized text (including escaped newlines / base64 / JSON extraction) using booleans only
  let inspectedKeyText = stripWrappingQuotes(rawKey)
    .replace(/\\\\r\\\\n/g, '\n')
    .replace(/\\\\n/g, '\n')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  if (!/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(inspectedKeyText) && privateKey) {
    inspectedKeyText = privateKey;
  }

  return {
    GOOGLE_SHEET_ID: {
      exists: sheetIdExists,
      nonEmpty: normalizedId.length > 0,
    },
    GOOGLE_SERVICE_ACCOUNT_EMAIL: {
      exists: emailExists,
      nonEmpty: normalizedEmail.length > 0 || clientEmailFromJson.length > 0,
    },
    GOOGLE_PRIVATE_KEY: {
      exists: keyExists,
      nonEmpty: stripWrappingQuotes(rawKey).length > 0,
      hasBeginPrivateKey: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(inspectedKeyText),
      hasEndPrivateKey: /-----END [A-Z0-9 ]*PRIVATE KEY-----/.test(inspectedKeyText),
      validPemStructure: PEM_KEY_PATTERN.test(privateKey),
    },
  };
}

export function isSheetsConfigured(): boolean {
  return getSheetsConfig().configured;
}

let cachedToken: { token: string; expiresAtMs: number } | null = null;
const ensuredTabs = new Set<string>();
const tabSheetIds = new Map<string, number>();

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getAccessToken(): Promise<string> {
  const { configured, clientEmail, privateKey } = getSheetsConfig();
  if (!configured) {
    throw new Error('Google Sheets service account credentials are not configured.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAtMs > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status}): ${text}`);
  }

  const data = (await tokenRes.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: data.access_token,
    expiresAtMs: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function sheetsFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { spreadsheetId } = getSheetsConfig();
  const token = await getAccessToken();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}${path}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Sheets API error (${res.status}): ${errText}`);
  }
  return (await res.json()) as T;
}

interface SpreadsheetMeta {
  sheets: { properties: { sheetId: number; title: string } }[];
}

async function getSpreadsheetMeta(): Promise<SpreadsheetMeta> {
  return sheetsFetch<SpreadsheetMeta>('?fields=sheets.properties(sheetId,title)');
}

async function ensureTab(tabName: string): Promise<number> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) {
    throw new Error(`Unknown sheet tab: ${tabName}`);
  }

  if (ensuredTabs.has(tabName) && tabSheetIds.has(tabName)) {
    return tabSheetIds.get(tabName)!;
  }

  const meta = await getSpreadsheetMeta();
  for (const s of meta.sheets) {
    tabSheetIds.set(s.properties.title, s.properties.sheetId);
  }
  let existing = meta.sheets.find((s) => s.properties.title === tabName);

  if (!existing) {
    const created = await sheetsFetch<{
      replies: { addSheet: { properties: { sheetId: number; title: string } } }[];
    }>(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: tabName } } }],
      }),
    });
    existing = { properties: created.replies[0].addSheet.properties };
    tabSheetIds.set(tabName, existing.properties.sheetId);
  }

  if (!ensuredTabs.has(tabName)) {
    const range = `${encodeURIComponent(tabName)}!A1:Z1`;
    const firstRow = await sheetsFetch<{ values?: string[][] }>(`/values/${range}`);
    if (!firstRow.values || firstRow.values.length === 0 || firstRow.values[0].length === 0) {
      await sheetsFetch(`/values/${encodeURIComponent(tabName)}!A1?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      });
    }
    ensuredTabs.add(tabName);
  }

  return existing.properties.sheetId;
}

export async function readTabRows(tabName: string): Promise<SheetRow[]> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) throw new Error(`Unknown tab ${tabName}`);
  await ensureTab(tabName);

  const range = `${encodeURIComponent(tabName)}!A1:Z5000`;
  const data = await sheetsFetch<{ values?: string[][] }>(`/values/${range}`);
  const rows = data.values || [];
  if (rows.length <= 1) return [];

  const sheetHeaders = rows[0];
  return rows.slice(1).map((row) => {
    const obj: SheetRow = {};
    for (let i = 0; i < headers.length; i++) {
      const key = headers[i];
      const colIdx = sheetHeaders.indexOf(key);
      obj[key] = colIdx >= 0 ? row[colIdx] ?? '' : row[i] ?? '';
    }
    return obj;
  });
}

export async function appendTabRow(tabName: string, row: SheetRow): Promise<void> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) throw new Error(`Unknown tab ${tabName}`);
  await ensureTab(tabName);

  const values = headers.map((h) => row[h] ?? '');
  await sheetsFetch(
    `/values/${encodeURIComponent(tabName)}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values: [values] }),
    }
  );
}

export async function updateTabRowByKey(
  tabName: string,
  keyField: string,
  keyValue: string,
  updatedRow: SheetRow
): Promise<boolean> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) throw new Error(`Unknown tab ${tabName}`);
  await ensureTab(tabName);

  const range = `${encodeURIComponent(tabName)}!A1:Z5000`;
  const data = await sheetsFetch<{ values?: string[][] }>(`/values/${range}`);
  const rows = data.values || [];
  if (rows.length <= 1) return false;

  const sheetHeaders = rows[0];
  const keyColIdx = sheetHeaders.indexOf(keyField);
  if (keyColIdx < 0) return false;

  const rowIdx = rows.findIndex((r, idx) => idx > 0 && (r[keyColIdx] ?? '') === keyValue);
  if (rowIdx < 0) return false;

  const rowNumber = rowIdx + 1;
  const values = headers.map((h) => updatedRow[h] ?? '');
  const endCol = String.fromCharCode(64 + headers.length);
  await sheetsFetch(
    `/values/${encodeURIComponent(tabName)}!A${rowNumber}:${endCol}${rowNumber}?valueInputOption=RAW`,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [values] }),
    }
  );
  return true;
}

export async function upsertTabRowsByKey(
  tabName: string,
  keyField: string,
  entries: SheetRow[]
): Promise<void> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) throw new Error(`Unknown tab ${tabName}`);
  await ensureTab(tabName);

  const existing = await readTabRows(tabName);
  const map = new Map<string, SheetRow>();
  for (const r of existing) {
    if (r[keyField]) map.set(r[keyField], r);
  }
  for (const entry of entries) {
    map.set(entry[keyField], { ...(map.get(entry[keyField]) || {}), ...entry });
  }

  const allValues = [headers, ...Array.from(map.values()).map((r) => headers.map((h) => r[h] ?? ''))];
  await sheetsFetch(`/values/${encodeURIComponent(tabName)}!A1:Z5000:clear`, { method: 'POST' });
  await sheetsFetch(`/values/${encodeURIComponent(tabName)}!A1?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values: allValues }),
  });
}

export async function deleteTabRowByKey(
  tabName: string,
  keyField: string,
  keyValue: string
): Promise<boolean> {
  const headers = TAB_HEADERS[tabName];
  if (!headers) throw new Error(`Unknown tab ${tabName}`);
  const sheetId = await ensureTab(tabName);

  const range = `${encodeURIComponent(tabName)}!A1:Z5000`;
  const data = await sheetsFetch<{ values?: string[][] }>(`/values/${range}`);
  const rows = data.values || [];
  if (rows.length <= 1) return false;

  const sheetHeaders = rows[0];
  const keyColIdx = sheetHeaders.indexOf(keyField);
  if (keyColIdx < 0) return false;

  const rowIdx = rows.findIndex((r, idx) => idx > 0 && (r[keyColIdx] ?? '') === keyValue);
  if (rowIdx < 0) return false;

  await sheetsFetch(':batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIdx,
              endIndex: rowIdx + 1,
            },
          },
        },
      ],
    }),
  });
  return true;
}
