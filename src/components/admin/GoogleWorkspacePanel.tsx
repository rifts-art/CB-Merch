import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  HardDrive,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { WorkspaceConnectionBar } from './GoogleWorkspaceButton';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchAdminAnnouncements,
  fetchAdminMediaLibrary,
  fetchAdminProducts,
} from '../../services/adminService';
import {
  getWorkspaceAccessToken,
  getWorkspaceUser,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  workspaceSignOut,
} from '../../services/workspaceAuth';
import {
  CBMERCH_SHEET_SCHEMA,
  createCBMerchSpreadsheet,
  createDriveFolder,
  getDriveDownloadUrl,
  getDriveImageEmbedUrl,
  getSpreadsheetMetadata,
  listDriveFiles,
  listDriveSpreadsheets,
  readSheetTabValues,
  setDriveFilePublicReadable,
  trashDriveFile,
  uploadFileToDrive,
  WorkspaceAuthExpiredError,
  writeTabRowsToSpreadsheet,
  type DriveFileItem,
  type SpreadsheetMetadata,
} from '../../services/googleWorkspace';

interface GoogleWorkspacePanelProps {
  /** True when rendered on the pre-env-config setup screen (disables backend sync actions). */
  setupOnly?: boolean;
}

export function GoogleWorkspacePanel({ setupOnly = false }: GoogleWorkspacePanelProps) {
  const { showToast } = useToast();

  const [user, setUser] = useState<User | null>(() => getWorkspaceUser());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getWorkspaceAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'sheets' | 'drive'>('sheets');

  // Spreadsheets state
  const [spreadsheets, setSpreadsheets] = useState<DriveFileItem[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [sheetSearch, setSheetSearch] = useState('');
  const [manualSheetId, setManualSheetId] = useState('');
  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState('');
  const [tabRows, setTabRows] = useState<string[][]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('CBMerch Marketplace Database');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveFilter, setDriveFilter] = useState<'all' | 'images' | 'videos' | 'archives'>('all');
  const [newFolderName, setNewFolderName] = useState('CBMerch Assets');

  // Confirmation dialog states for ALL mutating Workspace operations
  const [confirmCreateSheet, setConfirmCreateSheet] = useState(false);
  const [confirmBackupToSheet, setConfirmBackupToSheet] = useState(false);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [confirmCreateFolder, setConfirmCreateFolder] = useState(false);
  const [pendingShareFile, setPendingShareFile] = useState<DriveFileItem | null>(null);
  const [pendingTrashFile, setPendingTrashFile] = useState<DriveFileItem | null>(null);
  const [mutating, setMutating] = useState(false);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        setNeedsAuth(true);
      }
      showToast(err instanceof Error ? err.message : fallbackMessage, 'error');
    },
    [showToast]
  );

  const loadSpreadsheets = useCallback(async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setLoadingSheets(true);
    try {
      const list = await listDriveSpreadsheets(token, sheetSearch);
      setSpreadsheets(list);
    } catch (err) {
      handleAuthError(err, 'Unable to load Google Spreadsheets.');
    } finally {
      setLoadingSheets(false);
    }
  }, [sheetSearch, handleAuthError]);

  const loadDriveAssets = useCallback(async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setLoadingDrive(true);
    try {
      const list = await listDriveFiles({
        accessToken: token,
        query: driveSearch,
        filter: driveFilter,
        pageSize: 30,
      });
      setDriveFiles(list);
    } catch (err) {
      handleAuthError(err, 'Unable to load Google Drive files.');
    } finally {
      setLoadingDrive(false);
    }
  }, [driveSearch, driveFilter, handleAuthError]);

  useEffect(() => {
    if (!needsAuth) {
      if (activeTab === 'sheets') {
        loadSpreadsheets();
      } else {
        loadDriveAssets();
      }
    }
  }, [needsAuth, activeTab, loadSpreadsheets, loadDriveAssets]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleWorkspaceSignIn();
      setUser(res.user);
      setNeedsAuth(false);
      showToast(`Connected Google Workspace (${res.user.email}).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google Sign-In failed.', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await workspaceSignOut();
    setUser(null);
    setNeedsAuth(true);
    setSpreadsheets([]);
    setDriveFiles([]);
    setSelectedMeta(null);
    setTabRows([]);
  };

  const inspectSpreadsheet = async (rawIdOrUrl: string) => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    const urlMatch = rawIdOrUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const id = (urlMatch ? urlMatch[1] : rawIdOrUrl).trim();
    if (!id) return;

    setLoadingRows(true);
    try {
      const meta = await getSpreadsheetMetadata(token, id);
      setSelectedMeta(meta);
      const firstTitle = meta.sheets[0]?.title || '';
      setSelectedTabTitle(firstTitle);
      if (firstTitle) {
        const values = await readSheetTabValues(token, meta.spreadsheetId, firstTitle);
        setTabRows(values);
      } else {
        setTabRows([]);
      }
    } catch (err) {
      handleAuthError(err, 'Unable to inspect spreadsheet.');
    } finally {
      setLoadingRows(false);
    }
  };

  const handleSelectTab = async (tabTitle: string) => {
    if (!selectedMeta) return;
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setSelectedTabTitle(tabTitle);
    setLoadingRows(true);
    try {
      const values = await readSheetTabValues(token, selectedMeta.spreadsheetId, tabTitle);
      setTabRows(values);
    } catch (err) {
      handleAuthError(err, 'Unable to read sheet tab.');
    } finally {
      setLoadingRows(false);
    }
  };

  const handleConfirmCreateSheet = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setConfirmCreateSheet(false);
      return;
    }
    setMutating(true);
    try {
      const created = await createCBMerchSpreadsheet(token, newSheetTitle);
      setSelectedMeta(created);
      const firstTitle = created.sheets[0]?.title || 'products';
      setSelectedTabTitle(firstTitle);
      setTabRows([CBMERCH_SHEET_SCHEMA[firstTitle] || []]);
      setConfirmCreateSheet(false);
      await loadSpreadsheets();
      showToast(`Created "${created.title}" with all 7 CBMerch tabs.`, 'success');
    } catch (err) {
      handleAuthError(err, 'Unable to create spreadsheet.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmBackupToSheet = async () => {
    if (!selectedMeta) return;
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setConfirmBackupToSheet(false);
      return;
    }
    setMutating(true);
    try {
      const [products, announcements, media] = await Promise.all([
        fetchAdminProducts(),
        fetchAdminAnnouncements(),
        fetchAdminMediaLibrary(),
      ]);

      await writeTabRowsToSpreadsheet({
        accessToken: token,
        spreadsheetId: selectedMeta.spreadsheetId,
        tabName: 'products',
        headers: CBMERCH_SHEET_SCHEMA.products,
        rows: products.map((p) => [
          p.id,
          p.title,
          p.slug,
          p.description || '',
          p.category,
          p.product_type,
          String(p.price_inr),
          p.banner_path || '',
          p.external_download_url || '',
          JSON.stringify(p.product_media || []),
          p.is_published ? 'TRUE' : 'FALSE',
          p.created_at,
          p.updated_at,
        ]),
      });

      await writeTabRowsToSpreadsheet({
        accessToken: token,
        spreadsheetId: selectedMeta.spreadsheetId,
        tabName: 'announcements',
        headers: CBMERCH_SHEET_SCHEMA.announcements,
        rows: announcements.map((a) => [
          a.id,
          a.title,
          a.description,
          a.image_path || '',
          a.is_published ? 'TRUE' : 'FALSE',
          a.created_at,
          a.updated_at,
        ]),
      });

      await writeTabRowsToSpreadsheet({
        accessToken: token,
        spreadsheetId: selectedMeta.spreadsheetId,
        tabName: 'media_library',
        headers: CBMERCH_SHEET_SCHEMA.media_library,
        rows: media.map((m) => [m.id, m.label, m.url, m.media_type, m.folder, m.created_at]),
      });

      setConfirmBackupToSheet(false);
      await inspectSpreadsheet(selectedMeta.spreadsheetId);
      showToast(
        `Synced ${products.length} resources, ${announcements.length} announcements, and ${media.length} media URLs to Google Sheets.`,
        'success'
      );
    } catch (err) {
      handleAuthError(err, 'Failed to sync CBMerch catalog to Google Sheet.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmUploadFile = async () => {
    if (!pendingUploadFile) return;
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setPendingUploadFile(null);
      return;
    }
    setMutating(true);
    try {
      const uploaded = await uploadFileToDrive({
        accessToken: token,
        file: pendingUploadFile,
        makePublic: true,
      });
      setPendingUploadFile(null);
      await loadDriveAssets();
      showToast(`Uploaded "${uploaded.name}" to Google Drive.`, 'success');
    } catch (err) {
      handleAuthError(err, 'Failed to upload file to Google Drive.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmCreateFolder = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setConfirmCreateFolder(false);
      return;
    }
    setMutating(true);
    try {
      const folder = await createDriveFolder(token, newFolderName);
      setConfirmCreateFolder(false);
      await loadDriveAssets();
      showToast(`Created folder "${folder.name}" in Google Drive.`, 'success');
    } catch (err) {
      handleAuthError(err, 'Unable to create Drive folder.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmShareFile = async () => {
    if (!pendingShareFile) return;
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setPendingShareFile(null);
      return;
    }
    setMutating(true);
    try {
      await setDriveFilePublicReadable(token, pendingShareFile.id);
      setDriveFiles((prev) =>
        prev.map((f) => (f.id === pendingShareFile.id ? { ...f, shared: true } : f))
      );
      showToast(`Public viewing enabled on "${pendingShareFile.name}".`, 'success');
      setPendingShareFile(null);
    } catch (err) {
      handleAuthError(err, 'Unable to share Drive file.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmTrashFile = async () => {
    if (!pendingTrashFile) return;
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setPendingTrashFile(null);
      return;
    }
    setMutating(true);
    try {
      await trashDriveFile(token, pendingTrashFile.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== pendingTrashFile.id));
      showToast(`Moved "${pendingTrashFile.name}" to trash.`, 'success');
      setPendingTrashFile(null);
    } catch (err) {
      handleAuthError(err, 'Unable to trash file.');
    } finally {
      setMutating(false);
    }
  };

  const copyValue = async (id: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
    showToast('Copied to clipboard.', 'success');
  };

  return (
    <div className="space-y-6">
      <WorkspaceConnectionBar
        user={user}
        needsAuth={needsAuth}
        isLoggingIn={isLoggingIn}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />

      {!needsAuth && (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-[#29231F] pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('sheets')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'sheets'
                  ? 'bg-[#795B45] text-white'
                  : 'border border-[#29231F] bg-[#161311] text-[#E8DDCE]/75 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              Google Sheets
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('drive')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'drive'
                  ? 'bg-[#795B45] text-white'
                  : 'border border-[#29231F] bg-[#161311] text-[#E8DDCE]/75 hover:text-white'
              }`}
            >
              <HardDrive className="h-4 w-4" aria-hidden="true" />
              Google Drive Assets
            </button>
          </div>

          {activeTab === 'sheets' ? (
            <div className="space-y-6">
              {/* Create new CBMerch Spreadsheet + Open by ID */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Database className="h-4 w-4 text-[#795B45]" aria-hidden="true" />
                    Create Formatted CBMerch Database Sheet
                  </div>
                  <p className="text-xs text-[#E8DDCE]/70 leading-relaxed">
                    Provision a new Google Spreadsheet pre-configured with all 7 CBMerch tabs (
                    <code className="font-mono text-[#E8DDCE]">products</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">announcements</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">site_content</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">site_settings</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">admins</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">admin_invitations</code>,{' '}
                    <code className="font-mono text-[#E8DDCE]">media_library</code>).
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      placeholder="Spreadsheet title"
                      className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                    />
                    <button
                      type="button"
                      onClick={() => setConfirmCreateSheet(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#795B45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] shrink-0 min-h-[40px]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create Sheet
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-5 space-y-3">
                  <div className="text-sm font-semibold text-white">
                    Open Any Spreadsheet by ID or URL
                  </div>
                  <p className="text-xs text-[#E8DDCE]/70 leading-relaxed">
                    Inspect real worksheet tab names and preview live cell ranges without assuming
                    default sheet titles.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      inspectSpreadsheet(manualSheetId);
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      value={manualSheetId}
                      onChange={(e) => setManualSheetId(e.target.value)}
                      placeholder="Paste Spreadsheet ID or https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 font-mono text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-4 py-2 text-xs font-semibold text-[#E8DDCE] hover:bg-[#795B45] hover:text-white min-h-[40px]"
                    >
                      Inspect
                    </button>
                  </form>
                </div>
              </div>

              {/* Recent Google Spreadsheets */}
              <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="font-display text-sm font-semibold text-white">
                    Your Google Sheets
                  </h3>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#E8DDCE]/50"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={sheetSearch}
                        onChange={(e) => setSheetSearch(e.target.value)}
                        placeholder="Filter sheets..."
                        className="rounded-lg border border-[#29231F] bg-[#111111] pl-8 pr-3 py-1.5 text-xs text-white focus:border-[#795B45] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={loadSpreadsheets}
                      className="rounded-lg border border-[#29231F] bg-[#111111] p-2 text-[#E8DDCE] hover:text-white"
                      title="Refresh spreadsheets"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {loadingSheets ? (
                  <div className="text-xs text-[#E8DDCE]/65 py-4">Loading spreadsheets...</div>
                ) : spreadsheets.length === 0 ? (
                  <div className="text-xs text-[#E8DDCE]/65 py-4">
                    No Google Sheets found matching your filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {spreadsheets.map((sheet) => {
                      const isSelected = selectedMeta?.spreadsheetId === sheet.id;
                      return (
                        <div
                          key={sheet.id}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                            isSelected
                              ? 'border-[#795B45] bg-[#211C18]'
                              : 'border-[#29231F] bg-[#111111] hover:border-[#795B45]/50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {sheet.name}
                            </div>
                            <div className="mt-1 font-mono text-[10px] text-[#E8DDCE]/50 truncate">
                              {sheet.id}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => inspectSpreadsheet(sheet.id)}
                              className="rounded-md bg-[#795B45] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#8C6B52]"
                            >
                              {isSelected ? 'Reload Tabs' : 'Inspect'}
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => copyValue(sheet.id, sheet.id)}
                                className="inline-flex items-center gap-1 rounded border border-[#29231F] bg-[#181513] px-2 py-1 text-[10px] text-[#E8DDCE] hover:text-white"
                                title="Copy GOOGLE_SHEET_ID"
                              >
                                {copiedId === sheet.id ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                ID
                              </button>
                              {sheet.webViewLink && (
                                <a
                                  href={sheet.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded p-1 text-[#E8DDCE]/70 hover:text-white"
                                  title="Open in Google Sheets"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Spreadsheet Tab Inspector & Sync */}
              {selectedMeta && (
                <div className="rounded-2xl border border-[#795B45]/40 bg-[#161311] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#E8DDCE]/60">Active Spreadsheet</div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {selectedMeta.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[#E8DDCE]/75">
                        <span>ID: {selectedMeta.spreadsheetId}</span>
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(`meta-${selectedMeta.spreadsheetId}`, selectedMeta.spreadsheetId)
                          }
                          className="text-[#E8DDCE] hover:text-white underline"
                        >
                          Copy ID
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!setupOnly && (
                        <button
                          type="button"
                          onClick={() => setConfirmBackupToSheet(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#795B45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Sync Live Catalog to Sheet
                        </button>
                      )}
                      {selectedMeta.spreadsheetUrl && (
                        <a
                          href={selectedMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#29231F] bg-[#111111] px-3.5 py-2 text-xs text-[#E8DDCE] hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open Sheet
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Actual detected tabs (never assumes Sheet1) */}
                  <div className="flex flex-wrap gap-1.5">
                    {selectedMeta.sheets.map((tab) => (
                      <button
                        key={tab.sheetId}
                        type="button"
                        onClick={() => handleSelectTab(tab.title)}
                        className={`rounded-md px-3 py-1.5 text-xs font-mono border transition-colors ${
                          selectedTabTitle === tab.title
                            ? 'border-[#795B45] bg-[#795B45] text-white'
                            : 'border-[#29231F] bg-[#111111] text-[#E8DDCE]/75 hover:text-white'
                        }`}
                      >
                        {tab.title}
                      </button>
                    ))}
                  </div>

                  {loadingRows ? (
                    <div className="text-xs text-[#E8DDCE]/65 py-6">Loading sheet rows...</div>
                  ) : tabRows.length === 0 ? (
                    <div className="rounded-xl border border-[#29231F] bg-[#111111] p-6 text-center text-xs text-[#E8DDCE]/65">
                      Tab "{selectedTabTitle}" is currently empty.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#29231F] bg-[#111111]">
                      <table className="w-full text-left text-[11px] font-mono">
                        <thead className="border-b border-[#29231F] bg-[#181513] text-[#E8DDCE]">
                          <tr>
                            {tabRows[0].map((col, idx) => (
                              <th key={idx} className="px-3 py-2.5 whitespace-nowrap font-semibold">
                                {col || `Col ${idx + 1}`}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#29231F] text-[#E8DDCE]/80">
                          {tabRows.slice(1, 26).map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[#181513]/70">
                              {tabRows[0].map((_, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-2 max-w-[220px] truncate"
                                  title={row[cIdx] || ''}
                                >
                                  {row[cIdx] || ''}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {tabRows.length > 26 && (
                        <div className="border-t border-[#29231F] px-3 py-2 text-[10px] text-[#E8DDCE]/55">
                          Showing first 25 data rows of {tabRows.length - 1}.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Drive Actions & Filter Bar */}
              <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#E8DDCE]/50"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={driveSearch}
                      onChange={(e) => setDriveSearch(e.target.value)}
                      placeholder="Search Google Drive assets..."
                      className="w-full rounded-lg border border-[#29231F] bg-[#111111] pl-10 pr-4 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(['all', 'images', 'videos', 'archives'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setDriveFilter(f)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
                          driveFilter === f
                            ? 'border-[#795B45] bg-[#795B45] text-white'
                            : 'border-[#29231F] bg-[#111111] text-[#E8DDCE]/75 hover:text-white'
                        }`}
                      >
                        {f === 'all'
                          ? 'All'
                          : f === 'images'
                            ? 'Images'
                            : f === 'videos'
                              ? 'Videos'
                              : 'Clips & Packs'}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setConfirmCreateFolder(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#29231F] bg-[#111111] px-3 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F]"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      New Folder
                    </button>

                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#795B45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      Upload File
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) setPendingUploadFile(file);
                        }}
                      />
                    </label>
                  </div>
                </div>

                {loadingDrive ? (
                  <div className="text-xs text-[#E8DDCE]/65 py-8 text-center">
                    Loading Google Drive files...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="rounded-xl border border-[#29231F] bg-[#111111] p-8 text-center text-xs text-[#E8DDCE]/65">
                    No files matched your filter in Google Drive.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {driveFiles.map((file) => {
                      const isImg = file.mimeType.startsWith('image/');
                      const copyTarget = isImg
                        ? getDriveImageEmbedUrl(file)
                        : getDriveDownloadUrl(file);
                      return (
                        <div
                          key={file.id}
                          className="rounded-xl border border-[#29231F] bg-[#111111] p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {file.name}
                            </div>
                            <div className="mt-1 font-mono text-[10px] text-[#E8DDCE]/55 truncate">
                              {file.mimeType}
                            </div>
                            <div className="mt-1 text-[10px] text-[#E8DDCE]/65">
                              {file.shared ? 'Public link enabled' : 'Private file'}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#29231F]">
                            <button
                              type="button"
                              onClick={() => copyValue(file.id, copyTarget)}
                              className="inline-flex items-center gap-1 rounded border border-[#29231F] bg-[#181513] px-2.5 py-1 text-[11px] text-[#E8DDCE] hover:text-white"
                            >
                              {copiedId === file.id ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {isImg ? 'Copy Image URL' : 'Copy Link'}
                            </button>

                            <div className="flex items-center gap-1">
                              {!file.shared && (
                                <button
                                  type="button"
                                  onClick={() => setPendingShareFile(file)}
                                  className="rounded p-1.5 text-[#E8DDCE]/75 hover:bg-[#29231F] hover:text-white"
                                  title="Enable public link"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {file.webViewLink && (
                                <a
                                  href={file.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded p-1.5 text-[#E8DDCE]/75 hover:bg-[#29231F] hover:text-white"
                                  title="Open in Drive"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setPendingTrashFile(file)}
                                className="rounded p-1.5 text-red-400 hover:bg-red-950/40"
                                title="Move to trash"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Mandatory explicit user confirmation dialogs for every mutating Workspace API call */}
      <ConfirmDialog
        open={confirmCreateSheet}
        title="Create New CBMerch Google Sheet?"
        description={`Create a new Google Spreadsheet named "${
          newSheetTitle.trim() || 'CBMerch Marketplace Database'
        }" in your Google Drive with 7 pre-formatted tabs (products, announcements, site_content, site_settings, admins, admin_invitations, media_library)?`}
        confirmLabel="Create Spreadsheet"
        busy={mutating}
        onConfirm={handleConfirmCreateSheet}
        onCancel={() => setConfirmCreateSheet(false)}
      />

      <ConfirmDialog
        open={confirmBackupToSheet}
        title="Overwrite Tabs in Selected Google Sheet?"
        description={`Sync and overwrite the "products", "announcements", and "media_library" tabs inside "${selectedMeta?.title}" with your current CBMerch catalog? Existing rows in those 3 tabs will be replaced.`}
        confirmLabel="Sync to Sheet"
        destructive
        busy={mutating}
        onConfirm={handleConfirmBackupToSheet}
        onCancel={() => setConfirmBackupToSheet(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingUploadFile)}
        title="Upload Asset to Google Drive?"
        description={`Upload "${pendingUploadFile?.name}" to your Google Drive and set link sharing to Anyone with the link can view?`}
        confirmLabel="Confirm Upload"
        busy={mutating}
        onConfirm={handleConfirmUploadFile}
        onCancel={() => setPendingUploadFile(null)}
      />

      <ConfirmDialog
        open={confirmCreateFolder}
        title="Create Folder in Google Drive?"
        description={`Create a new folder named "${newFolderName}" in your Google Drive?`}
        confirmLabel="Create Folder"
        busy={mutating}
        onConfirm={handleConfirmCreateFolder}
        onCancel={() => setConfirmCreateFolder(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingShareFile)}
        title="Make Drive File Publicly Readable?"
        description={`Update sharing permissions on "${pendingShareFile?.name}" so anyone with the link can view or download it?`}
        confirmLabel="Enable Public Link"
        busy={mutating}
        onConfirm={handleConfirmShareFile}
        onCancel={() => setPendingShareFile(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingTrashFile)}
        title="Move File to Google Drive Trash?"
        description={`Move "${pendingTrashFile?.name}" to your Google Drive trash?`}
        confirmLabel="Move to Trash"
        destructive
        busy={mutating}
        onConfirm={handleConfirmTrashFile}
        onCancel={() => setPendingTrashFile(null)}
      />
    </div>
  );
}
