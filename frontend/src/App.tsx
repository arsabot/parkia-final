import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';

// Pages
import { LandingPage } from './pages/LandingPage';
import { NosotrosPage } from './pages/NosotrosPage';
import { ContactoPage } from './pages/ContactoPage';
import { SearchPage } from './pages/SearchPage';
import { ParkingDetailPage } from './pages/ParkingDetailPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { MyReservationsPage } from './pages/MyReservationsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { ProfilePage } from './pages/ProfilePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { HelpCenterPage } from './pages/help/HelpCenterPage';
import { FaqPage } from './pages/help/FaqPage';
import { TermsPage, PrivacyPage } from './pages/help/LegalPage';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminParkingsPage } from './pages/admin/AdminParkingsPage';
import { AdminSpacesPage } from './pages/admin/AdminSpacesPage';
import { AdminReservationsPage } from './pages/admin/AdminReservationsPage';
import { AdminGatePage } from './pages/admin/AdminGatePage'
import { ChatWidget } from './components/common/ChatWidget';

// Protected Route for Admin or Owner Roles
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-parkia-page-dark">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  // Not logged in -> redirect to login with saved location
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in but not admin/owner (e.g. driver) -> redirect to search, NEVER login to prevent redirect loop
  if (!isAdmin) {
    return <Navigate to="/search" replace />;
  }

  return <>{children}</>;
};

// Protected Route strictly for Super Admin (Ariel - Alta/Baja de Estacionamientos)
const SuperAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, isSuperAdmin, isOwner } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-parkia-page-dark">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isSuperAdmin) {
    // If garage owner, send to operator gate; if driver, send to search
    return <Navigate to={isOwner ? "/admin/gate" : "/search"} replace />;
  }

  return <>{children}</>;
};

// Protected Route for Authenticated Users
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-parkia-page-dark">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

// Al cambiar de página vuelve arriba; si la URL trae #ancla (por ejemplo /#como-funciona),
// espera a que la sección exista y hace scroll hasta ella.
const ScrollManager: React.FC = () => {
  const { pathname, hash } = useLocation();
  React.useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      return;
    }
    let tries = 0;
    let timer = 0;
    const tryScroll = () => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (tries++ < 30) timer = window.setTimeout(tryScroll, 100);
    };
    tryScroll();
    return () => window.clearTimeout(timer);
  }, [pathname, hash]);
  return null;
};

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  // Todas las páginas (incluida la landing) comparten el mismo navbar y footer.
  <div className="flex flex-col min-h-screen bg-[var(--pk-bg0)] text-[var(--pk-tx)] transition-colors">
    <ScrollManager />
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
    <ChatWidget />
  </div>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <FavoritesProvider>
              <AppLayout>
              <Routes>
                {/* Public & Driver Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/nosotros" element={<NosotrosPage />} />
                <Route path="/contacto" element={<ContactoPage />} />
                <Route path="/ayuda" element={<HelpCenterPage />} />
                <Route path="/ayuda/preguntas-frecuentes" element={<FaqPage />} />
                <Route path="/preguntas-frecuentes" element={<Navigate to="/ayuda/preguntas-frecuentes" replace />} />
                <Route path="/terminos" element={<TermsPage />} />
                <Route path="/privacidad" element={<PrivacyPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/parking/:id" element={<ParkingDetailPage />} />
                <Route path="/booking/confirmation/:id" element={<BookingConfirmationPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Driver Protected Routes */}
                <Route
                  path="/my-reservations"
                  element={
                    <ProtectedRoute>
                      <MyReservationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/favorites"
                  element={
                    <ProtectedRoute>
                      <FavoritesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/perfil"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Protected Routes */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/gate"
                  element={
                    <AdminRoute>
                      <AdminGatePage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/parkings"
                  element={
                    <SuperAdminRoute>
                      <AdminParkingsPage />
                    </SuperAdminRoute>
                  }
                />
                <Route
                  path="/admin/spaces"
                  element={
                    <AdminRoute>
                      <AdminSpacesPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/reservations"
                  element={
                    <AdminRoute>
                      <AdminReservationsPage />
                    </AdminRoute>
                  }
                />

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppLayout>
          </FavoritesProvider>
        </ToastProvider>
      </AuthProvider>
        </LanguageProvider>
    </ThemeProvider>
  </BrowserRouter>
  );
};

export default App;
