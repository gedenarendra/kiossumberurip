import { apiClient } from "@/lib/api";
import { saveStoredToken } from "@/context/auth/authStorage";
import { createBranchApi, updateBranchApi } from "@/services/api/backendServices";
import { createBranch, editBranch } from "@/services/catalog/categoryBranchService";
import { DEFAULT_BRANCHES, MOCK_USERS } from "@/data/mockData";
import {
  isMockApiEnabled,
  matchDefaultBranch,
  normalizeBranchRecord,
  sanitizeStoredUser,
} from "@/services/auth/sessionHelpers";

function createAuthError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function fetchBackendBranches() {
  const branchRes = await apiClient.get("/branches", {
    params: { includeInactive: true },
  });
  const rawList = branchRes.data?.data;
  if (Array.isArray(rawList) && rawList.length > 0) {
    return rawList.map(normalizeBranchRecord).filter(Boolean);
  }
  return [];
}

/**
 * Hydrate session and active branches from backend when not in mock mode.
 */
export async function fetchInitialSession() {
  const [meRes, branches] = await Promise.all([
    apiClient.get("/auth/me"),
    fetchBackendBranches(),
  ]);
  const rawUser = meRes.data?.data?.user || meRes.data?.data;
  const verifiedUser = sanitizeStoredUser(rawUser);
  if (!verifiedUser) return null;

  const activeBranch = matchDefaultBranch(
    branches,
    verifiedUser.activeBranchId,
  );
  return { user: verifiedUser, branches, activeBranch };
}

/**
 * Authenticate user credentials against mock data or backend API.
 */
export async function authenticateUser({ username, password }) {
  const cleanUsername = String(username || "").trim();
  const cleanPassword = String(password || "");

  if (!cleanUsername || !cleanPassword) {
    throw createAuthError(400, "Username dan password wajib diisi.");
  }

  if (isMockApiEnabled()) {
    const mockUser = MOCK_USERS[cleanUsername];
    if (!mockUser || cleanPassword !== "password123") {
      throw createAuthError(401, "Username atau password salah.");
    }
    return {
      accessToken: `mock-token-${mockUser.role}-${Date.now()}`,
      user: mockUser,
      branches: DEFAULT_BRANCHES,
      activeBranch: matchDefaultBranch(
        DEFAULT_BRANCHES,
        mockUser.defaultBranchId,
      ),
    };
  }

  const loginResponse = await apiClient.post("/auth/login", {
    username: cleanUsername,
    password: cleanPassword,
  });

  const payload = loginResponse.data?.data || {};
  const accessToken = payload.token || payload.accessToken;
  const verifiedUser = sanitizeStoredUser(payload.user);
  if (!accessToken || !verifiedUser) {
    throw createAuthError(500, "Respons login dari server tidak valid.");
  }

  // Persist token immediately so subsequent /branches call is authenticated
  saveStoredToken(accessToken);
  const branches = await fetchBackendBranches();

  return {
    accessToken,
    user: verifiedUser,
    branches,
    activeBranch: matchDefaultBranch(branches, verifiedUser.activeBranchId),
  };
}

/**
 * Notify backend of logout when running against real API (optional endpoint).
 */
export async function logoutUser() {
  // Backend JWT is stateless; session is cleared locally in AuthContext.
}

/**
 * Validate and resolve a branch switch against mock or backend API.
 */
export async function resolveActiveBranch(branchId, branches) {
  if (
    branchId === null ||
    branchId === undefined ||
    String(branchId).trim() === ""
  ) {
    throw createAuthError(400, "ID cabang tidak valid.");
  }

  if (isMockApiEnabled()) {
    const targetId = Number(branchId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw createAuthError(400, "ID cabang tidak valid.");
    }
    const foundBranch = branches.find((branch) => branch.id === targetId);
    if (!foundBranch) {
      throw createAuthError(404, "Cabang tidak ditemukan.");
    }
    return { branch: foundBranch, token: null, user: null };
  }

  const branchSwitchResponse = await apiClient.patch("/auth/active-branch", {
    branchId: String(branchId),
  });
  const switchData = branchSwitchResponse.data?.data || {};
  const nextToken = switchData.token || null;
  const nextUser = switchData.user ? sanitizeStoredUser(switchData.user) : null;
  const resolvedId = switchData.activeBranchId || branchId;
  const foundBranch =
    branches.find((branch) => String(branch.id) === String(resolvedId)) ||
    branches[0] ||
    null;

  return { branch: foundBranch, token: nextToken, user: nextUser };
}

export async function addBranchAction(branches, payload) {
  if (!isMockApiEnabled()) {
    const created = await createBranchApi(payload);
    return { isMock: false, branch: created };
  }
  const { newBranch, nextBranches } = createBranch(branches, payload);
  return { isMock: true, branch: newBranch, nextBranches };
}

export async function updateBranchAction(branches, branchId, updates) {
  if (!isMockApiEnabled()) {
    const updated = await updateBranchApi(branchId, updates);
    return { isMock: false, updated };
  }
  const nextBranches = editBranch(branches, branchId, updates);
  const updatedTarget = nextBranches.find((b) => b.id === branchId) || null;
  return { isMock: true, nextBranches, updated: updatedTarget };
}
