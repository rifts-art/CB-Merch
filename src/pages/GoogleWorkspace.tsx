import { AdminLayout } from '../components/admin/AdminLayout';
import { GoogleWorkspacePanel } from '../components/admin/GoogleWorkspacePanel';

export default function GoogleWorkspacePage() {
  return (
    <AdminLayout title="Google Workspace" breadcrumb="Admin / Google Workspace">
      <div className="space-y-6">
        <p className="text-xs text-[#E8DDCE]/75 leading-relaxed max-w-2xl">
          Connect your Google account to browse and upload Twixtors, banners, and previews in Google
          Drive, inspect your Google Sheets tabs, or create and sync a formatted CBMerch spreadsheet.
        </p>
        <GoogleWorkspacePanel />
      </div>
    </AdminLayout>
  );
}
