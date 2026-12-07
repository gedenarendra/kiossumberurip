import { apiClient } from '@/lib/api';
import { DEFAULT_BRANCHES, MOCK_USERS } from '@/data/mockData';
import {
  isMockApiEnabled,
  matchDefaultBranch,
  sanitizeStoredUser,
} from '@/hooks/auth/sessionHelpers';

function createAuthError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Hydrate session and active branches from backend when not in mock mode.
 */
export async function fetchInitialSession() {
  const [meRes, branchRes] = await Promise.all([
    apiClient.get('/auth/me'),
    apiClient.get('/branches', { params: { isActive: true } }),
  ]);
  const verifiedUser = sanitizeStoredUser(meRes.data?.data?.user);
  if (!verifiedUser) return null;

  const list = branchRes.data?.data?.branches;
  const branches = Array.isArray(list) && list.length > 0 ? list : DEFAULT_BRANCHES;
  const activeBranch = matchDefaultBranch(branches, verifiedUser.defaultBranchId);
  return { user: verifiedUser, branches, activeBranch };
}

/**
 * Authenticate user credentials against mock data or backend API.
 */
export async function authenticateUser({ username, password }) {
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanUsername || !cleanPassword) {
    throw createAuthError(400, 'Username dan password wajib diisi.');
  }

  if (isMockApiEnabled()) {
    const mockUser = MOCK_USERS[cleanUsername];
    if (!mockUser || cleanPassword !== 'password123') {
      throw createAuthError(401, 'Username atau password salah.');
    }
    return {
      accessToken: `mock-token-${mockUser.role}-${Date.now()}`,
      user: mockUser,
      branches: DEFAULT_BRANCHES,
      activeBranch: matchDefaultBranch(DEFAULT_BRANCHES, mockUser.defaultBranchId),
    };
  }

  const loginResponse = await apiClient.post('/auth/login', {
    username: cleanUsername,
    password: cleanPassword,
  });

  const { accessToken, user: apiUser } = loginResponse.data?.data || {};
  const verifiedUser = sanitizeStoredUser(apiUser);
  if (!accessToken || !verifiedUser) {
    throw createAuthError(500, 'Respons login dari server tidak valid.');
  }

  let branches = DEFAULT_BRANCHES;
  try {
    const branchRes = await apiClient.get('/branches', {
      params: { isActive: true },
    });
    const list = branchRes.data?.data?.branches;
    if (Array.isArray(list) && list.length > 0) {
      branches = list;
    }
  } catch {
    // Keep default branches fallback if branch fetch fails
  }

  return {
    accessToken,
    user: verifiedUser,
    branches,
    activeBranch: matchDefaultBranch(branches, verifiedUser.defaultBranchId),
  };
}

/**
 * Notify backend of logout when running against real API.
 */
export async function logoutUser(accessToken) {
  if (!isMockApiEnabled() && accessToken) {
    try {
      await apiClient.post('/auth/logout', {});
    } catch {
      // Proceed with local session cleanup regardless of server logout result
    }
  }
}

/**
 * Validate and resolve a branch switch against mock or backend API.
 */
export async function resolveActiveBranch(branchId, branches) {
  const targetId = Number(branchId);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createAuthError(400, 'ID cabang tidak valid.');
  }

  if (isMockApiEnabled()) {
    const foundBranch = branches.find((branch) => branch.id === targetId);
    if (!foundBranch) {
      throw createAuthError(404, 'Cabang tidak ditemukan.');
    }
    return foundBranch;
  }

  const branchSwitchResponse = await apiClient.patch('/auth/active-branch', {
    branchId: targetId,
  });
  const updatedBranch = branchSwitchResponse.data?.data?.activeBranch;
  return branches.find((branch) => branch.id === targetId) || updatedBranch || null;
}
