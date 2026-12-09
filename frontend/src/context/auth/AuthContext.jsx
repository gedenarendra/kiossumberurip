import { createContext, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '@/lib/api';
import {
  DEFAULT_BRANCHES,
  isBranchLockedUser,
  isMockApiEnabled,
  matchDefaultBranch,
} from '@/hooks/auth/sessionHelpers';
import {
  authenticateUser,
  fetchInitialSession,
  logoutUser,
  resolveActiveBranch,
} from '@/hooks/auth/authService';
import { createBranch, editBranch } from '@/hooks/catalog/categoryBranchHooks';
import {
  clearStoredSession,
  loadStoredActiveBranch,
  loadStoredBranches,
  loadStoredToken,
  loadStoredUser,
  saveStoredBranches,
  saveStoredSession,
} from '@/context/auth/authStorage';

export { DEFAULT_BRANCHES };

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadStoredUser);
  const [branches, setBranches] = useState(loadStoredBranches);
  const [activeBranch, setActiveBranchState] = useState(loadStoredActiveBranch);
  const [isInitializing, setIsInitializing] = useState(
    () => Boolean(loadStoredToken()) && !isMockApiEnabled()
  );

  /**
   * Menghapus sesi lokal (token, profil user, cabang aktif) dan me-reset state user.
   * Dipakai saat logout, saat validasi sesi awal gagal, atau saat interceptor API menerima 401.
   */
  const clearSession = () => {
    clearStoredSession();
    setUser(null);
  };

  useEffect(() => {
    // Titipkan clearSession ke modul Axios agar respons 401 dari API otomatis me-logout user.
    setUnauthorizedHandler(clearSession);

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
  }, []);

  const login = async (credentials) => {
    const result = await authenticateUser(credentials);
    const resolvedBranches = isMockApiEnabled() ? branches : result.branches;
    const locked = isBranchLockedUser(result.user);
    const resolvedActive = locked
      ? matchDefaultBranch(resolvedBranches, result.user.defaultBranchId)
      : resolvedBranches.find(
          (b) => b.id === result.user.defaultBranchId && b.isActive !== false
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
      throw new Error('Karyawan hanya dapat mengakses lokasi yang ditugaskan.');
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

  const addBranch = (payload) => {
    const { newBranch, nextBranches } = createBranch(branches, payload);
    persistBranches(nextBranches);
    return newBranch;
  };

  const updateBranch = (branchId, updates) => {
    const nextBranches = editBranch(branches, branchId, updates);
    persistBranches(nextBranches);
    const updatedTarget = nextBranches.find((b) => b.id === branchId);
    if (updatedTarget && activeBranch?.id === branchId) {
      setActiveBranchState(updatedTarget);
      saveStoredSession({ activeBranch: updatedTarget });
    }
  };

  const resetBranches = () => {
    persistBranches(DEFAULT_BRANCHES);
    setActiveBranchState(DEFAULT_BRANCHES[0]);
    saveStoredSession({ activeBranch: DEFAULT_BRANCHES[0] });
  };

  return (
    <AuthContext.Provider
      value={{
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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
