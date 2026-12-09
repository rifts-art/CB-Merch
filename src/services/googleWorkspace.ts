import { clearCachedWorkspaceToken } from './workspaceAuth';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  thumbnailLink?: string;
  iconLink?: string;
  shared?: boolean;
  parents?: string[];
}

export interface SpreadsheetTabMeta {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SpreadsheetTabMeta[];
}

export class WorkspaceAuthExpiredError extends Error {
  constructor(message = 'Your Google Workspace session expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceAuthExpiredError';
  }
}

async function googleApiFetch<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearCachedWorkspaceToken();
    throw new WorkspaceAuthExpiredError();
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `Google API request failed (${res.status}).`);
  }

  return data as T;
}

// ---------------------------------------------------------------------------
// GOOGLE DRIVE HELPERS & API
// ---------------------------------------------------------------------------

export function getDriveImageEmbedUrl(file: DriveFileItem): string {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(file.id)}`;
}

export function getDriveDownloadUrl(file: DriveFileItem): string {
  if (file.webViewLink) return file.webViewLink;
  return `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view?usp=sharing`;
}

export function getDriveDirectMediaUrl(file: DriveFileItem): string {
  if (file.mimeType.startsWith('image/')) {
    return getDriveImageEmbedUrl(file);
  }
  if (file.mimeType.startsWith('video/')) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(file.id)}`;
  }
  return getDriveDownloadUrl(file);
}

export async function listDriveFiles(params: {
  accessToken: string;
  query?: string;
  filter?: 'all' | 'images' | 'videos' | 'spreadsheets' | 'archives';
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const clauses = ['trashed = false'];
  if (params.filter === 'images') {
    clauses.push("mimeType contains 'image/'");
  } else if (params.filter === 'videos') {
    clauses.push("mimeType contains 'video/'");
  } else if (params.filter === 'spreadsheets') {
    clauses.push("mimeType = 'application/vnd.google-apps.spreadsheet'");
  } else if (params.filter === 'archives') {
    clauses.push(
      "(mimeType contains 'zip' or mimeType contains 'rar' or mimeType contains '7z' or mimeType contains 'video/' or mimeType = 'application/octet-stream')"
    );
  }

  if (params.query && params.query.trim()) {
    const escaped = params.query.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const searchParams = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(Math.min(Math.max(params.pageSize ?? 30, 1), 100)),
    orderBy: 'modifiedTime desc',
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,thumbnailLink,iconLink,shared,parents)',
  });

  const res = await googleApiFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
    params.accessToken
  );
  return Array.isArray(res.files) ? res.files : [];
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string
): Promise<DriveFileItem> {
  return googleApiFetch<DriveFileItem>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: folderName.trim() || 'CBMerch Assets',
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
}

export async function uploadFileToDrive(params: {
  accessToken: string;
  file: File;
  folderId?: string;
  makePublic?: boolean;
}): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: params.file.name,
    mimeType: params.file.type || 'application/octet-stream',
  };
  if (params.folderId) {
    metadata.parents = [params.folderId];
  }

  const boundary = `cbmerch_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
    metadata
  )}\r\n--${boundary}\r\nContent-Type: ${params.file.type || 'application/octet-stream'}\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;

  const bodyBlob = new Blob([metaPart, params.file, endPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,thumbnailLink,shared',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBlob,
    }
  );

  if (res.status === 401) {
    clearCachedWorkspaceToken();
    throw new WorkspaceAuthExpiredError();
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${errText}`);
  }

  const uploaded = (await res.json()) as DriveFileItem;

  if (params.makePublic && uploaded.id) {
    await setDriveFilePublicReadable(params.accessToken, uploaded.id);
    uploaded.shared = true;
  }

  return uploaded;
}

export async function setDriveFilePublicReadable(
  accessToken: string,
  fileId: string
): Promise<void> {
  await googleApiFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    }
  );
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  await googleApiFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}

// ---------------------------------------------------------------------------
// GOOGLE SHEETS HELPERS & API (Always inspects actual tab names)
// ---------------------------------------------------------------------------

export const CBMERCH_SHEET_SCHEMA: Record<string, string[]> = {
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
  site_settings: ['setting_key', 'setting_value', 'updated_at'],
  admins: ['id', 'email', 'password_hash', 'role', 'invited_by', 'created_at'],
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
  media_library: ['id', 'label', 'url', 'media_type', 'folder', 'created_at'],
};

function formatA1Range(sheetTitle: string, cellRange: string): string {
  const safeTitle = sheetTitle.replace(/'/g, "''");
  return `'${safeTitle}'!${cellRange}`;
}

export async function listDriveSpreadsheets(
  accessToken: string,
  searchQuery = ''
): Promise<DriveFileItem[]> {
  return listDriveFiles({
    accessToken,
    query: searchQuery,
    filter: 'spreadsheets',
    pageSize: 30,
  });
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const data = await googleApiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: {
      properties?: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets || [])
      .filter((s) => s.properties?.title)
      .map((s) => ({
        sheetId: s.properties!.sheetId,
        title: s.properties!.title,
        rowCount: s.properties!.gridProperties?.rowCount,
        columnCount: s.properties!.gridProperties?.columnCount,
      })),
  };
}

export async function readSheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:Z200'
): Promise<string[][]> {
  const range = encodeURIComponent(formatA1Range(sheetTitle, cellRange));
  const data = await googleApiFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}`,
    accessToken
  );
  return Array.isArray(data.values) ? data.values : [];
}

export async function createCBMerchSpreadsheet(
  accessToken: string,
  title: string
): Promise<SpreadsheetMetadata> {
  const sheetNames = Object.keys(CBMERCH_SHEET_SCHEMA);
  const created = await googleApiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId: number; title: string } }[];
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.trim() || 'CBMerch Marketplace Database',
      },
      sheets: sheetNames.map((name) => ({
        properties: { title: name },
      })),
    }),
  });

  // Populate header rows for all 7 schema tabs
  await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: sheetNames.map((name) => ({
          range: formatA1Range(name, 'A1'),
          values: [CBMERCH_SHEET_SCHEMA[name]],
        })),
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl: created.spreadsheetUrl,
    sheets: (created.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? '',
    })),
  };
}

export async function writeTabRowsToSpreadsheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName: string;
  headers: string[];
  rows: string[][];
}): Promise<void> {
  const meta = await getSpreadsheetMetadata(params.accessToken, params.spreadsheetId);
  const exists = meta.sheets.some((s) => s.title === params.tabName);
  if (!exists) {
    await googleApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        params.spreadsheetId
      )}:batchUpdate`,
      params.accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: params.tabName } } }],
        }),
      }
    );
  }

  const clearRange = encodeURIComponent(formatA1Range(params.tabName, 'A1:Z5000'));
  await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      params.spreadsheetId
    )}/values/${clearRange}:clear`,
    params.accessToken,
    { method: 'POST' }
  );

  const putRange = encodeURIComponent(formatA1Range(params.tabName, 'A1'));
  await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      params.spreadsheetId
    )}/values/${putRange}?valueInputOption=RAW`,
    params.accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [params.headers, ...params.rows],
      }),
    }
  );
}
