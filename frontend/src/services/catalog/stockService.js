/**
 * Compute stock risk level from current branch stock and minimum threshold.
 */
export function getStockRiskStatus(stock, minStock, category) {
  if (category === 'Jasa') return 'aman';
  const qty = Number(stock) || 0;
  const min = Number(minStock) || 0;
  if (qty <= Math.max(2, Math.floor(min * 0.4))) return 'kritis';
  if (qty <= min) return 'waspada';
  return 'aman';
}

/**
 * Filter spare-part items by search query and cross-branch risk status.
 */
export function filterInventorySpareparts(items, branches, { search = '', riskFilter = 'Semua' }) {
  const searchQuery = search.trim().toLowerCase();
  return items.filter((item) => {
    if (item.category === 'Jasa' || item.isActive === false) return false;
    if (
      searchQuery &&
      !item.name.toLowerCase().includes(searchQuery) &&
      !item.sku.toLowerCase().includes(searchQuery)
    ) {
      return false;
    }
    if (riskFilter === 'Semua') return true;
    return branches.some(
      (branch) =>
        getStockRiskStatus(item.stockByBranch[branch.id] ?? 0, item.minStock, item.category) ===
        riskFilter
    );
  });
}

/**
 * Set physical stock quantity for a specific item and branch.
 */
export function setBranchStock(items, itemId, branchId, nextQty) {
  const parsed = Number(nextQty);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error('Stok harus berupa angka bulat 0 atau lebih.');
  }
  return items.map((item) => {
    if (item.id !== itemId) return item;
    return {
      ...item,
      stockByBranch: {
        ...item.stockByBranch,
        [branchId]: parsed,
      },
    };
  });
}

/**
 * Adjust physical stock by delta (clamped at 0) and return { nextItems, nextQty }.
 */
export function stepBranchStock(items, itemId, branchId, delta) {
  const targetItem = items.find((item) => item.id === itemId);
  const current = Number(targetItem?.stockByBranch[branchId] ?? 0);
  const nextQty = Math.max(0, current + delta);
  return {
    nextQty,
    nextItems: setBranchStock(items, itemId, branchId, nextQty),
  };
}

/**
 * Count active spareparts per stock risk status across visible branches.
 */
export function computeStockRiskCounts(items, visibleBranches) {
  const counts = { kritis: 0, waspada: 0, aman: 0 };
  for (const item of items) {
    if (item.category === 'Jasa' || item.isActive === false) continue;
    for (const branch of visibleBranches) {
      const risk = getStockRiskStatus(item.stockByBranch[branch.id] ?? 0, item.minStock, item.category);
      counts[risk] += 1;
    }
  }
  return counts;
}
