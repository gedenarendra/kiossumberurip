import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { setActiveBranchRequiredHandler, setUnauthorizedHandler } from "@/lib/api";
import { useOptionalToast } from "@/context/toast/ToastContext";
import {
  DEFAULT_BRANCHES,
  isBranchLockedUser,
  isMockApiEnabled,
  matchDefaultBranch,
} from "@/services/auth/sessionHelpers";
import {
  addBranchAction,
  authenticateUser,
  fetchInitialSession,
  logoutUser,
  resolveActiveBranch,
  updateBranchAction,
} from "@/services/auth/authService";
import {
  clearStoredSession,
  loadStoredActiveBranch,
  loadStoredBranches,
  loadStoredToken,
  loadStoredUser,
  saveStoredBranches,
  saveStoredSession,
} from "@/context/auth/authStorage";

export { DEFAULT_BRANCHES };

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadStoredUser);
  const [branches, setBranches] = useState(loadStoredBranches);
  const [activeBranch, setActiveBranchState] = useState(loadStoredActiveBranch);
  const [isInitializing, setIsInitializing] = useState(
    () => Boolean(loadStoredToken()) && !isMockApiEnabled(),
  );
  const toast = useOptionalToast();

  /**
   * Menghapus sesi lokal (token, profil user, cabang aktif) dan me-reset state user.
   * Dipakai saat logout, saat validasi sesi awal gagal, atau saat interceptor API menerima 401.
   */
  const clearSession = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  useEffect(() => {
    // Titipkan handler 401 dan 428 ke modul Axios dari layer Context.
    setUnauthorizedHandler(clearSession);
    setActiveBranchRequiredHandler((err) => {
      toast?.warning(err?.message || "Pilih cabang aktif terlebih dahulu.");
      window.dispatchEvent(new CustomEvent("ksu:focus-branch-select"));
    });
    return () => {
      setUnauthorizedHandler(null);
      setActiveBranchRequiredHandler(null);
    };
  }, [clearSession, toast]);

  useEffect(() => {
    const token = loadStoredToken();
    if (!token || isMockApiEnabled()) {
      return undefined;
    }

    // Guard `cancelled` mencegah update state jika provider ter-unmount sebelum fetch selesai.
    let cancelled = false;
    (async () => {
      try {
        const session = await fetchInitialSession();
        if (cancelled) return;
        if (!session) {
          clearSession();
          return;
        }
        setUser(session.user);
        setBranches(session.branches);
        setActiveBranchState(session.activeBranch);
        saveStoredSession({
          user: session.user,
          activeBranch: session.activeBranch,
        });
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const result = await authenticateUser(credentials);
    const resolvedBranches = isMockApiEnabled() ? branches : result.branches;
    const locked = isBranchLockedUser(result.user);
    const resolvedActive = locked
      ? matchDefaultBranch(resolvedBranches, result.user.defaultBranchId)
      : resolvedBranches.find(
          (b) => b.id === result.user.defaultBranchId && b.isActive !== false,
        ) ||
        resolvedBranches.find((b) => b.isActive !== false) ||
        result.activeBranch;

    saveStoredSession({
      accessToken: result.accessToken,
      user: result.user,
      activeBranch: resolvedActive,
    });
    setUser(result.user);
    setBranches(resolvedBranches);
    setActiveBranchState(resolvedActive);
    return result.user;
  };

  const logout = async () => {
    const token = loadStoredToken();
    await logoutUser(token);
    clearSession();
  };

  const changeActiveBranch = async (branchId) => {
    if (isBranchLockedUser(user)) {
      throw new Error("Karyawan hanya dapat mengakses lokasi yang ditugaskan.");
    }
    const result = await resolveActiveBranch(branchId, branches);
    const nextBranch = result?.branch || result;
    if (nextBranch) {
      setActiveBranchState(nextBranch);
      saveStoredSession({
        ...(result?.token ? { accessToken: result.token } : {}),
        ...(result?.user ? { user: result.user } : {}),
        activeBranch: nextBranch,
      });
      if (result?.user) {
        setUser(result.user);
      }
    }
    return nextBranch;
  };

  const persistBranches = (nextBranches) => {
    setBranches(nextBranches);
    saveStoredBranches(nextBranches);
  };

  const addBranch = async (payload) => {
    const res = await addBranchAction(branches, payload);
    if (!res.isMock) {
      setBranches((prev) => {
        const next = [...prev, res.branch];
        saveStoredBranches(next);
        return next;
      });
    } else {
      persistBranches(res.nextBranches);
    }
    return res.branch;
  };

  const updateBranch = async (branchId, updates) => {
    const res = await updateBranchAction(branches, branchId, updates);
    if (!res.isMock) {
      setBranches((prev) => {
        const next = prev.map((b) =>
          b.id === branchId ? { ...b, ...res.updated } : b,
        );
        saveStoredBranches(next);
        return next;
      });
      if (activeBranch?.id === branchId) {
        const nextActive = { ...activeBranch, ...res.updated };
        setActiveBranchState(nextActive);
        saveStoredSession({ activeBranch: nextActive });
      }
      return res.updated;
    }
    persistBranches(res.nextBranches);
    if (res.updated && activeBranch?.id === branchId) {
      setActiveBranchState(res.updated);
      saveStoredSession({ activeBranch: res.updated });
    }
    return res.updated;
  };

  const resetBranches = () => {
    persistBranches(DEFAULT_BRANCHES);
    setActiveBranchState(DEFAULT_BRANCHES[0]);
    saveStoredSession({ activeBranch: DEFAULT_BRANCHES[0] });
  };

  const value = useMemo(
    () => ({
      user,
      branches,
      activeBranch,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      logout,
      changeActiveBranch,
      addBranch,
      updateBranch,
      resetBranches,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, branches, activeBranch, isInitializing],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
