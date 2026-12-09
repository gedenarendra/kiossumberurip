import { Navigate, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { useAuth } from "@/context/auth/AuthContext";
import { useToast } from "@/context/toast/ToastContext";
import { getDefaultRouteForRole } from "@/services/auth/sessionHelpers";

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const notifiedRef = useRef(false);

  const isUnauthorizedRole =
    isAuthenticated &&
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user?.role);

  // Toast dipicu lewat useEffect + ref agar tidak mengubah state ToastProvider di tengah fase render
  // dan tidak muncul dua kali saat React StrictMode menjalankan render ulang.
  useEffect(() => {
    if (isUnauthorizedRole && !notifiedRef.current) {
      notifiedRef.current = true;
      toast.error(
        "Anda tidak memiliki izin untuk mengakses halaman tersebut.",
        "Akses Ditolak",
      );
    }
  }, [isUnauthorizedRole, toast]);

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm font-medium text-slate-600">
            Memuat sesi...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isUnauthorizedRole) {
    return <Navigate to={getDefaultRouteForRole(user?.role)} replace />;
  }

  return children;
}
