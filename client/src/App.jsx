import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { RequireAdmin, RequireAuth } from './components/layout/ProtectedRoute';

import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { StoryDetailPage } from './pages/StoryDetailPage';
import { WatchPage } from './pages/WatchPage';
import { SearchPage } from './pages/SearchPage';
import { LoginPage, RegisterPage, ProfilePage } from './pages/AuthPages';

import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminStories } from './pages/admin/AdminStories';
import { AdminEpisodes } from './pages/admin/AdminEpisodes';
import { AdminCategories } from './pages/admin/AdminCategories';
import { AdminUsers } from './pages/admin/AdminUsers';
import { AdminSettings } from './pages/admin/AdminSettings';

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public / Visitor Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/movies" element={<BrowsePage mode="movies" />} />
              <Route path="/series" element={<BrowsePage mode="series" />} />
              <Route path="/latest" element={<BrowsePage mode="latest" />} />
              <Route path="/popular" element={<BrowsePage mode="popular" />} />
              <Route path="/categories" element={<BrowsePage mode="categories" />} />
              <Route path="/categories/:slug" element={<BrowsePage mode="categories" />} />
              <Route path="/story/:idOrSlug" element={<StoryDetailPage />} />
              <Route path="/watch/:episodeId" element={<WatchPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/profile"
                element={
                  <RequireAuth>
                    <ProfilePage />
                  </RequireAuth>
                }
              />
            </Route>

            {/* Protected Admin Dashboard Routes */}
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<AdminOverview />} />
              <Route path="stories" element={<AdminStories />} />
              <Route path="episodes" element={<AdminEpisodes />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
