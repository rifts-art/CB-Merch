import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  File,
  Film,
  Image as ImageIcon,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { WorkspaceConnectionBar } from './GoogleWorkspaceButton';
import { useToast } from '../../contexts/ToastContext';
import {
  getWorkspaceAccessToken,
  getWorkspaceUser,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  workspaceSignOut,
} from '../../services/workspaceAuth';
import {
  getDriveDirectMediaUrl,
  getDriveDownloadUrl,
  getDriveImageEmbedUrl,
  listDriveFiles,
  setDriveFilePublicReadable,
  trashDriveFile,
  uploadFileToDrive,
  WorkspaceAuthExpiredError,
  type DriveFileItem,
} from '../../services/googleWorkspace';

interface DrivePickerModalProps {
  open: boolean;
  mode: 'image' | 'video' | 'download' | 'any';
  title?: string;
  onSelect: (url: string, file: DriveFileItem) => void;
  onClose: () => void;
}

export function DrivePickerModal({
  open,
  mode,
  title = 'Pick from Google Drive',
  onSelect,
  onClose,
}: DrivePickerModalProps) {
  const { showToast } = useToast();

  const [user, setUser] = useState<User | null>(() => getWorkspaceUser());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getWorkspaceAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [filter, setFilter] = useState<'all' | 'images' | 'videos' | 'archives'>(
    mode === 'image' ? 'images' : mode === 'video' ? 'videos' : 'all'
  );
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pending explicit user confirmations for mutating Drive calls
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [uploadMakePublic, setUploadMakePublic] = useState(true);
  const [pendingShareFile, setPendingShareFile] = useState<DriveFileItem | null>(null);
  const [pendingTrashFile, setPendingTrashFile] = useState<DriveFileItem | null>(null);
  const [mutating, setMutating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFilter(mode === 'image' ? 'images' : mode === 'video' ? 'videos' : 'all');
  }, [open, mode]);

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

  const loadFiles = useCallback(async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setLoadingFiles(true);
    setErrorMsg(null);
    try {
      const list = await listDriveFiles({
        accessToken: token,
        query: search,
        filter,
        pageSize: 36,
      });
      setFiles(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) {
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to browse Google Drive.');
    } finally {
      setLoadingFiles(false);
    }
  }, [filter, search]);

  useEffect(() => {
    if (open && !needsAuth) {
      loadFiles();
    }
  }, [open, needsAuth, loadFiles]);

  if (!open) return null;

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const result = await googleWorkspaceSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      showToast(`Connected as ${result.user.email}`, 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await workspaceSignOut();
    setUser(null);
    setNeedsAuth(true);
    setFiles([]);
  };

  const resolveUrlForMode = (file: DriveFileItem) => {
    if (mode === 'download') return getDriveDownloadUrl(file);
    if (mode === 'image' || file.mimeType.startsWith('image/')) return getDriveImageEmbedUrl(file);
    return getDriveDirectMediaUrl(file);
  };

  const handleConfirmUpload = async () => {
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
        makePublic: uploadMakePublic,
      });
      showToast(`Uploaded "${uploaded.name}" to Google Drive.`, 'success');
      setPendingUploadFile(null);
      await loadFiles();
      onSelect(resolveUrlForMode(uploaded), uploaded);
      onClose();
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) setNeedsAuth(true);
      showToast(err instanceof Error ? err.message : 'Drive upload failed.', 'error');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmShare = async () => {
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
      setFiles((prev) =>
        prev.map((f) => (f.id === pendingShareFile.id ? { ...f, shared: true } : f))
      );
      showToast(`"${pendingShareFile.name}" is now publicly readable via link.`, 'success');
      setPendingShareFile(null);
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) setNeedsAuth(true);
      showToast(err instanceof Error ? err.message : 'Unable to update sharing permissions.', 'error');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmTrash = async () => {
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
      setFiles((prev) => prev.filter((f) => f.id !== pendingTrashFile.id));
      showToast(`Moved "${pendingTrashFile.name}" to Google Drive trash.`, 'success');
      setPendingTrashFile(null);
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) setNeedsAuth(true);
      showToast(err instanceof Error ? err.message : 'Unable to trash file.', 'error');
    } finally {
      setMutating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="my-6 w-full max-w-4xl rounded-2xl border border-[#795B45]/40 bg-[#161311] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between border-b border-[#29231F] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
            <p className="text-xs text-[#E8DDCE]/65">
              Browse files in Google Drive or upload a new asset and attach its HTTPS URL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#E8DDCE]/70 hover:bg-[#29231F] hover:text-white"
            aria-label="Close Google Drive picker"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          <WorkspaceConnectionBar
            user={user}
            needsAuth={needsAuth}
            isLoggingIn={isLoggingIn}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />

          {errorMsg && (
            <div className="rounded-xl border border-red-800/60 bg-red-950/50 px-4 py-3 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {!needsAuth && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#E8DDCE]/50"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        loadFiles();
                      }
                    }}
                    placeholder="Search Google Drive files by name..."
                    className="w-full rounded-lg border border-[#29231F] bg-[#111111] pl-10 pr-4 py-2 text-xs text-white focus:border-[#795B45] focus:outline-none min-h-[40px]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['all', 'images', 'videos', 'archives'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                        filter === tab
                          ? 'border-[#795B45] bg-[#795B45] text-white'
                          : 'border-[#29231F] bg-[#111111] text-[#E8DDCE]/75 hover:text-white'
                      }`}
                    >
                      {tab === 'all'
                        ? 'All Files'
                        : tab === 'images'
                          ? 'Images'
                          : tab === 'videos'
                            ? 'Videos'
                            : 'Clips & Packs'}
                    </button>
                  ))}

                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#795B45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload to Drive
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          setUploadMakePublic(true);
                          setPendingUploadFile(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {loadingFiles ? (
                <div className="py-10 text-center text-xs text-[#E8DDCE]/65">
                  Loading files from Google Drive...
                </div>
              ) : files.length === 0 ? (
                <div className="rounded-xl border border-[#29231F] bg-[#111111] p-10 text-center text-xs text-[#E8DDCE]/65">
                  No matching files found in Google Drive. Try changing your search filter or upload
                  a file above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {files.map((file) => {
                    const isImg = file.mimeType.startsWith('image/');
                    const isVid = file.mimeType.startsWith('video/');
                    return (
                      <div
                        key={file.id}
                        className="rounded-xl border border-[#29231F] bg-[#111111] p-3 flex flex-col justify-between gap-3 hover:border-[#795B45]/60 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="h-14 w-16 rounded-lg overflow-hidden border border-[#29231F] bg-[#181513] shrink-0 flex items-center justify-center">
                            {isImg && file.thumbnailLink ? (
                              <img
                                src={file.thumbnailLink}
                                alt={file.name}
                                className="h-full w-full object-cover"
                              />
                            ) : isImg ? (
                              <ImageIcon className="h-5 w-5 text-[#795B45]" />
                            ) : isVid ? (
                              <Film className="h-5 w-5 text-[#795B45]" />
                            ) : (
                              <File className="h-5 w-5 text-[#E8DDCE]/60" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-white truncate" title={file.name}>
                              {file.name}
                            </div>
                            <div className="mt-1 text-[10px] font-mono text-[#E8DDCE]/55 truncate">
                              {file.mimeType.replace('application/vnd.google-apps.', 'google:')}
                            </div>
                            <div className="mt-1 text-[10px] text-[#E8DDCE]/60">
                              {file.shared ? 'Public link enabled' : 'Private in Drive'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#29231F]">
                          <button
                            type="button"
                            onClick={() => {
                              onSelect(resolveUrlForMode(file), file);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#795B45] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8C6B52]"
                          >
                            <Check className="h-3 w-3" /> Use File
                          </button>

                          <div className="flex items-center gap-1">
                            {!file.shared && (
                              <button
                                type="button"
                                onClick={() => setPendingShareFile(file)}
                                className="rounded p-1.5 text-[#E8DDCE]/75 hover:bg-[#29231F] hover:text-white"
                                title="Enable Anyone with link can view"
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
                                title="Open in Google Drive"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => setPendingTrashFile(file)}
                              className="rounded p-1.5 text-red-400 hover:bg-red-950/40"
                              title="Move to Google Drive trash"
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
            </>
          )}
        </div>
      </div>

      {/* Explicit user confirmation before uploading to Google Drive */}
      <ConfirmDialog
        open={Boolean(pendingUploadFile)}
        title="Upload File to Google Drive?"
        description={`Upload "${pendingUploadFile?.name}" (${
          pendingUploadFile ? Math.max(1, Math.round(pendingUploadFile.size / 1024)) : 0
        } KB) to your Google Drive${
          uploadMakePublic ? ' and set link access to Anyone with the link can view' : ''
        }?`}
        confirmLabel="Confirm Upload"
        busy={mutating}
        onConfirm={handleConfirmUpload}
        onCancel={() => setPendingUploadFile(null)}
      />

      {/* Explicit user confirmation before modifying Drive permissions */}
      <ConfirmDialog
        open={Boolean(pendingShareFile)}
        title="Make Google Drive File Publicly Readable?"
        description={`Update sharing permissions on "${pendingShareFile?.name}" so anyone with the link can view/download it?`}
        confirmLabel="Enable Public Link"
        busy={mutating}
        onConfirm={handleConfirmShare}
        onCancel={() => setPendingShareFile(null)}
      />

      {/* Explicit user confirmation before trashing Drive file */}
      <ConfirmDialog
        open={Boolean(pendingTrashFile)}
        title="Move File to Google Drive Trash?"
        description={`Move "${pendingTrashFile?.name}" to your Google Drive trash? Any CBMerch resource linking to this file may stop loading until updated.`}
        confirmLabel="Move to Trash"
        destructive
        busy={mutating}
        onConfirm={handleConfirmTrash}
        onCancel={() => setPendingTrashFile(null)}
      />
    </div>
  );
}
