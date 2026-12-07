import { getStockRiskStatus } from '@/hooks/catalog/stockHooks';

/**
 * Compute live revenue, transaction count, average ticket, and low-stock alerts (excluding cancelled).
 */
export function computeDashboardSummary(transactions, items, branches, selectedBranchId = 'all') {
  const scopedTransactions = transactions.filter((t) => {
    if (t.status === 'Dibatalkan') return false;
    if (selectedBranchId !== 'all' && t.branchId !== Number(selectedBranchId)) return false;
    return true;
  });

  const totalRevenue = scopedTransactions.reduce((sum, t) => sum + t.total, 0);
  const count = scopedTransactions.length;
  const avg = count > 0 ? Math.round(totalRevenue / count) : 0;

  const alerts = [];
  for (const item of items) {
    if (item.category === 'Jasa') continue;
    for (const branch of branches) {
      if (selectedBranchId !== 'all' && branch.id !== Number(selectedBranchId)) continue;
      const stock = Number(item.stockByBranch[branch.id] ?? 0);
      const risk = getStockRiskStatus(stock, item.minStock, item.category);
      if (risk === 'kritis' || risk === 'waspada') {
        alerts.push({
          id: `${item.id}-${branch.id}`,
          itemName: item.name,
          sku: item.sku,
          branchName: branch.name,
          stock,
          minStock: item.minStock,
          unit: item.unit,
          risk,
        });
      }
    }
  }

  alerts.sort((a, b) => (a.risk === 'kritis' ? -1 : 1) - (b.risk === 'kritis' ? -1 : 1));
  return { totalRevenue, count, avg, alerts };
}

/**
 * Compute per-branch transaction count, revenue (excluding cancelled), and critical stock count.
 */
export function computeBranchBreakdown(branches, transactions, items) {
  return branches.map((branch) => {
    const branchTrx = transactions.filter(
      (t) => t.branchId === branch.id && t.status !== 'Dibatalkan'
    );
    const revenue = branchTrx.reduce((sum, t) => sum + t.total, 0);
    const criticalCount = items.filter(
      (item) =>
        item.category !== 'Jasa' &&
        getStockRiskStatus(item.stockByBranch[branch.id] ?? 0, item.minStock, item.category) ===
          'kritis'
    ).length;
    return {
      id: branch.id,
      name: branch.name,
      trxCount: branchTrx.length,
      revenue,
      criticalCount,
    };
  });
}
