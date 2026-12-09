import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SiteProvider } from './contexts/SiteContext';
import { ToastProvider } from './contexts/ToastContext';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const Home = lazy(() => import('./pages/Home'));
const Twixtors = lazy(() => import('./pages/Twixtors'));
const Premium = lazy(() => import('./pages/Premium'));
const SearchPage = lazy(() => import('./pages/Search'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const Contact = lazy(() => import('./pages/Contact'));

const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const ProductManagement = lazy(() => import('./pages/ProductManagement'));
const AnnouncementManagement = lazy(() => import('./pages/AnnouncementManagement'));
const HomepageCms = lazy(() => import('./pages/HomepageCms'));
const MediaManagement = lazy(() => import('./pages/MediaManagement'));
const WebsiteTextCms = lazy(() => import('./pages/WebsiteTextCms'));
const AdminManagement = lazy(() => import('./pages/AdminManagement'));
const WebsiteSettings = lazy(() => import('./pages/WebsiteSettings'));
const GoogleWorkspace = lazy(() => import('./pages/GoogleWorkspace'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center text-xs text-[#E8DDCE]/70">
      Loading CBMerch...
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SiteProvider>
          <LoadingScreen />
          <ErrorBoundary>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/twixtors" element={<Twixtors />} />
                  <Route path="/premium" element={<Premium />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/product/:slug" element={<ProductDetails />} />
                  <Route path="/contact" element={<Contact />} />

                {/* Protected Admin Console (no public registration, no order routes) */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/twixtors" element={<ProductManagement productType="FREE" />} />
                <Route path="/admin/premium" element={<ProductManagement productType="PREMIUM" />} />
                <Route path="/admin/announcements" element={<AnnouncementManagement />} />
                <Route path="/admin/homepage" element={<HomepageCms />} />
                <Route path="/admin/media" element={<MediaManagement />} />
                <Route path="/admin/website-text" element={<WebsiteTextCms />} />
                <Route path="/admin/team" element={<AdminManagement />} />
                <Route path="/admin/settings" element={<WebsiteSettings />} />
                <Route path="/admin/workspace" element={<GoogleWorkspace />} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          </ErrorBoundary>
        </SiteProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
