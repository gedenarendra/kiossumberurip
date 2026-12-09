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
  const resolvedBranch =
    raw.activeBranchId ??
    raw.active_branch_id ??
    raw.branchId ??
    raw.branch_id ??
    raw.defaultBranchId ??
    1;
  return {
    id: raw.id ?? raw.user_id,
    name: String(raw.name ?? raw.full_name ?? ''),
    username: String(raw.username || ''),
    role: raw.role,
    defaultBranchId: resolvedBranch,
    activeBranchId: resolvedBranch,
  };
}

/**
 * Normalize a backend branch record into the frontend branch shape.
 */
export function normalizeBranchRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.branchId ?? raw.branch_id;
  const name = raw.name ?? raw.branch_name ?? '';
  return {
    id,
    name,
    address: raw.address || name,
    phone: raw.phone || '',
    isActive: raw.isActive ?? raw.is_active ?? true,
  };
}

/**
 * Match user's default branch from a branch list (supports string BR01 or numeric IDs).
 */
export function matchDefaultBranch(branches, defaultBranchId) {
  if (!Array.isArray(branches) || branches.length === 0) return DEFAULT_BRANCHES[0];
  return (
    branches.find((b) => String(b.id) === String(defaultBranchId)) ||
    branches.find((b) => b.isActive !== false) ||
    branches[0]
  );
}
