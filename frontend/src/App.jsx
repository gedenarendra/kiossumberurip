import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/context/toast/ToastContext';
import { ToastList } from '@/context/toast/ToastList';
import { AuthProvider } from '@/context/auth/AuthContext';
import { useAuth } from '@/context/auth/useAuth';
import { StoreProvider } from '@/context/store/StoreContext';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { getDefaultRouteForRole } from '@/services/auth/sessionHelpers';
import { LoginPage } from '@/pages/LoginPage';
import { PosPage } from '@/pages/PosPage';
import { TransactionsPage } from '@/pages/TransactionsPage';

const AdminDashboardPage = lazy(() =>
  import('@/pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminInventoryPage = lazy(() =>
  import('@/pages/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminMasterPage = lazy(() =>
  import('@/pages/AdminMasterPage').then((m) => ({ default: m.AdminMasterPage }))
);
const AdminRestockPage = lazy(() =>
  import('@/pages/AdminRestockPage').then((m) => ({ default: m.AdminRestockPage }))
);
const AdminAnalyticsPage = lazy(() =>
  import('@/pages/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Memuat halaman...
    </div>
  );
}

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user?.role)} replace />;
}

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/pos"
              element={
                <ProtectedRoute allowedRoles={['cashier', 'admin']}>
                  <PosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transactions"
              element={
                <ProtectedRoute allowedRoles={['cashier', 'admin']}>
                  <TransactionsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inventory"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminInventoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/master"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminMasterPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/restock"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminRestockPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Navigate to="/admin/dashboard" replace />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </Suspense>
        <ToastList />
      </StoreProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
