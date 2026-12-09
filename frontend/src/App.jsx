import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "@/context/toast/ToastContext";
import { AuthProvider, useAuth } from "@/context/auth/AuthContext";
import { StoreProvider } from "@/context/store/StoreContext";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { ProtectedRoute } from "@/components/common/ProtectedRoute";
import { LoginPage } from "@/pages/LoginPage";
import { PosPage } from "@/pages/PosPage";
import { TransactionsPage } from "@/pages/TransactionsPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { AdminInventoryPage } from "@/pages/AdminInventoryPage";
import { AdminMasterPage } from "@/pages/AdminMasterPage";
import { AdminRestockPage } from "@/pages/AdminRestockPage";
import { AdminAnalyticsPage } from "@/pages/AdminAnalyticsPage";

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user?.role === "admin" ? "/admin/dashboard" : "/pos"}
      replace
    />
  );
}

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/pos"
            element={
              <ProtectedRoute allowedRoles={["cashier", "admin"]}>
                <PosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/transactions"
            element={
              <ProtectedRoute allowedRoles={["cashier", "admin"]}>
                <TransactionsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminInventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/master"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminMasterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/restock"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminRestockPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <Navigate to="/admin/dashboard" replace />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </StoreProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
