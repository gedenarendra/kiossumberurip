import { DEFAULT_BRANCHES } from '@/data/mockData';
import { NAV_ROUTES } from '@/data/appConfig';

export { DEFAULT_BRANCHES };

const VALID_ROLES = new Set(['cashier', 'admin']);

/**
 * Return navigation destinations accessible to the given user role.
 */
export function getNavItemsForRole(role) {
  return NAV_ROUTES.filter((item) => item.roles.includes(role));
}

export const isMockApiEnabled = () => import.meta.env.VITE_USE_MOCK_API === 'true';

/**
 * Validate and normalize a user object read from storage or API.
 */
export function sanitizeStoredUser(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!VALID_ROLES.has(raw.role)) return null;
  return {
    id: raw.id,
    name: String(raw.name || ''),
    username: String(raw.username || ''),
    role: raw.role,
    defaultBranchId: Number(raw.defaultBranchId) || 1,
  };
}

/**
 * Match user's default branch from a branch list.
 */
export function matchDefaultBranch(branches, defaultBranchId) {
  if (!Array.isArray(branches) || branches.length === 0) return DEFAULT_BRANCHES[0];
  return branches.find((b) => b.id === defaultBranchId) || branches[0];
}
