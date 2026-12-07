import { DEFAULT_BRANCHES, sanitizeStoredUser } from "@/hooks/auth/sessionHelpers";

export const AUTH_STORAGE_KEYS = {
  token: "ksu_access_token",
  user: "ksu_user",
  activeBranch: "ksu_active_branch",
  branches: "ksu_mock_branches_v1",
};

export function loadStoredToken() {
  return localStorage.getItem(AUTH_STORAGE_KEYS.token);
}

export function loadStoredUser() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEYS.user);
    return saved ? sanitizeStoredUser(JSON.parse(saved)) : null;
  } catch (err) {
    console.warn(
      "[AuthContext] Gagal membaca ksu_user dari localStorage:",
      err,
    );
    return null;
  }
}

export function loadStoredBranches() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEYS.branches);
    if (!saved) return DEFAULT_BRANCHES;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_BRANCHES;
  } catch (err) {
    console.warn(
      "[AuthContext] Gagal membaca ksu_mock_branches_v1 dari localStorage:",
      err,
    );
    return DEFAULT_BRANCHES;
  }
}

export function loadStoredActiveBranch() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEYS.activeBranch);
    return saved ? JSON.parse(saved) : DEFAULT_BRANCHES[0];
  } catch (err) {
    console.warn(
      "[AuthContext] Gagal membaca ksu_active_branch dari localStorage:",
      err,
    );
    return DEFAULT_BRANCHES[0];
  }
}

export function saveStoredSession({ accessToken, user, activeBranch }) {
  if (accessToken !== undefined) {
    localStorage.setItem(AUTH_STORAGE_KEYS.token, accessToken);
  }
  if (user !== undefined) {
    localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(user));
  }
  if (activeBranch !== undefined) {
    localStorage.setItem(
      AUTH_STORAGE_KEYS.activeBranch,
      JSON.stringify(activeBranch),
    );
  }
}

export function clearStoredSession() {
  localStorage.removeItem(AUTH_STORAGE_KEYS.token);
  localStorage.removeItem(AUTH_STORAGE_KEYS.user);
  localStorage.removeItem(AUTH_STORAGE_KEYS.activeBranch);
}

export function saveStoredBranches(nextBranches) {
  localStorage.setItem(
    AUTH_STORAGE_KEYS.branches,
    JSON.stringify(nextBranches),
  );
}
