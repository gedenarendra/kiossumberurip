import { DEFAULT_BRANCHES } from "@/data/mockData";
import { NAV_ROUTES } from "@/data/appConfig";

export { DEFAULT_BRANCHES };

const VALID_ROLES = new Set(["cashier", "admin"]);

export function isBranchLockedUser(user) {
  return Boolean(user && user.role !== "admin");
}

export function getEmployeeTypeLabel(user, activeBranch = null) {
  if (!user) return "";
  if (user.role === "admin") return "Admin / Pemilik";
  return activeBranch?.name ? `Karyawan ${activeBranch.name}` : "Kasir";
}

/**
 * Return navigation destinations accessible to the given user role.
 */
export function getNavItemsForRole(role) {
  return NAV_ROUTES.filter((item) => item.roles.includes(role));
}

export const isMockApiEnabled = () =>
  import.meta.env.VITE_USE_MOCK_API === "true";

/**
 * Return the default landing route for a user role.
 */
export function getDefaultRouteForRole(role) {
  return role === "admin" ? "/admin/dashboard" : "/pos";
}

/**
 * Validate and normalize a user object read from storage or API.
 */
export function sanitizeStoredUser(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!VALID_ROLES.has(raw.role)) return null;
  const resolvedBranch =
    raw.role !== "admin"
      ? (raw.branchId ??
        raw.branch_id ??
        raw.defaultBranchId ??
        raw.activeBranchId ??
        raw.active_branch_id ??
        1)
      : (raw.activeBranchId ??
        raw.active_branch_id ??
        raw.branchId ??
        raw.branch_id ??
        raw.defaultBranchId ??
        1);
  return {
    id: raw.id ?? raw.user_id,
    name: String(raw.name ?? raw.full_name ?? ""),
    username: String(raw.username || ""),
    role: raw.role,
    defaultBranchId: resolvedBranch,
    activeBranchId: resolvedBranch,
  };
}

/**
 * Normalize a backend branch record into the frontend branch shape.
 */
export function normalizeBranchRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = raw.id ?? raw.branchId ?? raw.branch_id;
  const name = raw.name ?? raw.branch_name ?? "";
  return {
    id,
    name,
    address: raw.address || name,
    phone: raw.phone || "",
    isActive: raw.isActive ?? raw.is_active ?? true,
  };
}

const BRANCH_CODE_TO_NUMERIC = Object.freeze({
  BR01: 1,
  BR02: 2,
  BR03: 3,
});

/**
 * Match user's default branch from a branch list (supports string BR01 or numeric IDs).
 */
export function matchDefaultBranch(branches, defaultBranchId) {
  if (!Array.isArray(branches) || branches.length === 0)
    return DEFAULT_BRANCHES[0];
  const numericAlias = BRANCH_CODE_TO_NUMERIC[String(defaultBranchId)] ?? null;
  return (
    branches.find((b) => String(b.id) === String(defaultBranchId)) ||
    (numericAlias !== null
      ? branches.find((b) => String(b.id) === String(numericAlias))
      : null) ||
    branches.find((b) => b.isActive !== false) ||
    branches[0]
  );
}
