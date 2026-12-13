import { getStockRiskStatus } from '@/services/catalog/stockService';

/**
 * Compute live revenue, transaction count, average ticket, and low-stock alerts (excluding cancelled).
 */
export function computeDashboardSummary(transactions, items, branches, selectedBranchId = 'all') {
  const scopedTransactions = transactions.filter((t) => {
    if (t.status === 'Dibatalkan') return false;
    if (selectedBranchId !== 'all' && String(t.branchId) !== String(selectedBranchId)) return false;
    return true;
  });

  const totalRevenue = scopedTransactions.reduce((sum, t) => sum + t.total, 0);
  const count = scopedTransactions.length;
  const avg = count > 0 ? Math.round(totalRevenue / count) : 0;

  const alerts = [];
  for (const item of items) {
    if (item.category === 'Jasa') continue;
    for (const branch of branches) {
      if (selectedBranchId !== 'all' && String(branch.id) !== String(selectedBranchId)) continue;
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
      (t) => String(t.branchId) === String(branch.id) && t.status !== 'Dibatalkan'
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

const REVENUE_KEYS = [
  'total_penjualan',
  'total_omzet',
  'total_revenue',
  'total_sales',
  'total_penjualan_rp',
  'total_omzet_rp',
  'penjualan_bersih',
  'total_pendapatan',
  'omzet_total',
  'omzet',
  'penjualan',
  'revenue',
  'sales',
  'totalRevenue',
];

const COUNT_KEYS = [
  'total_transaksi',
  'jumlah_transaksi',
  'total_nota',
  'jumlah_nota',
  'trx_count',
  'total_orders',
  'transaksi',
  'totalTransactions',
  'count',
];

const AVG_KEYS = [
  'rata_rata_transaksi',
  'rata2_transaksi',
  'avg_transaksi',
  'rata_rata_nota',
  'avg_ticket',
  'average_order_value',
  'avg',
];

function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    const direct = Number(trimmed);
    if (Number.isFinite(direct)) return direct;
    const cleaned = Number(trimmed.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(cleaned) ? cleaned : 0;
  }
  return 0;
}

function pickNumber(obj, keys) {
  if (!obj || typeof obj !== 'object') return 0;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return toNumber(obj[key]);
    }
  }
  // Fallback: case-insensitive / partial match for dynamic DS keys (e.g. total_omzet_2026)
  for (const [entryKey, entryVal] of Object.entries(obj)) {
    const lower = entryKey.toLowerCase();
    if (keys.some((k) => lower.includes(k.toLowerCase()))) {
      const parsed = toNumber(entryVal);
      if (parsed !== 0) return parsed;
    }
  }
  return 0;
}

/**
 * Normalize backend /dashboard/summary payload into the frontend KPI & breakdown shape.
 */
export function mapBackendDashboardSummary(
  backendSummary,
  branches = [],
  selectedBranchId = 'all'
) {
  if (!backendSummary) return null;

  const rawKpi = backendSummary.kpi;
  const kpi = Array.isArray(rawKpi) ? rawKpi[0] || {} : rawKpi || {};
  const branchRows = Array.isArray(backendSummary.penjualan_per_cabang_bulan)
    ? backendSummary.penjualan_per_cabang_bulan
    : [];
  const categoryRows = Array.isArray(backendSummary.penjualan_per_kategori)
    ? backendSummary.penjualan_per_kategori
    : [];
  const rawAlerts = Array.isArray(backendSummary.peringatan_stok_teratas)
    ? backendSummary.peringatan_stok_teratas
    : [];

  // Aggregate branch performance across months if monthly rows are provided
  const branchMap = new Map();
  const branchByName = new Map();
  for (const branch of branches) {
    const entry = {
      id: branch.id,
      name: branch.name,
      trxCount: 0,
      revenue: 0,
      criticalCount: 0,
    };
    branchMap.set(String(branch.id), entry);
    branchByName.set(
      String(branch.name || '')
        .trim()
        .toLowerCase(),
      entry
    );
  }

  for (const row of branchRows) {
    const rowId = String(row.branch_id ?? row.branchId ?? row.cabang_id ?? '').trim();
    const rowName = String(
      row.branch_name ?? row.branchName ?? row.cabang ?? row.nama_cabang ?? ''
    ).trim();

    let current =
      (rowId && branchMap.get(rowId)) || (rowName && branchByName.get(rowName.toLowerCase()));
    if (!current) {
      const fallbackId = rowId || rowName;
      if (!fallbackId) continue;
      current = {
        id: fallbackId,
        name: rowName || fallbackId,
        trxCount: 0,
        revenue: 0,
        criticalCount: 0,
      };
      branchMap.set(String(current.id), current);
      if (rowName) branchByName.set(rowName.toLowerCase(), current);
    }

    current.trxCount += pickNumber(row, COUNT_KEYS);
    current.revenue += pickNumber(row, REVENUE_KEYS);
  }

  const alerts = rawAlerts
    .filter(
      (a) =>
        selectedBranchId === 'all' || String(a.branch_id ?? a.branchId) === String(selectedBranchId)
    )
    .map((a, idx) => {
      const riskRaw = String(a.risiko_stok ?? a.risk ?? 'waspada').toLowerCase();
      const risk = riskRaw.includes('kritis')
        ? 'kritis'
        : riskRaw.includes('waspada')
          ? 'waspada'
          : 'aman';
      return {
        id: `${a.product_id || a.sku || idx}-${a.branch_id || idx}`,
        itemName: a.product_name || a.itemName || 'Produk',
        sku: a.product_id || a.sku || '',
        branchName: a.branch_name || a.branchName || a.branch_id || '-',
        stock: toNumber(a.stok_sekarang ?? a.stock ?? 0),
        minStock: toNumber(a.minimum_stock ?? a.minStock ?? 0),
        unit: a.unit || 'Pcs',
        risk,
      };
    });

  for (const alert of alerts) {
    if (alert.risk === 'kritis') {
      const match = Array.from(branchMap.values()).find((b) => b.name === alert.branchName);
      if (match) match.criticalCount += 1;
    }
  }

  const branchBreakdown = Array.from(branchMap.values());
  const scopedBranch = selectedBranchId === 'all' ? null : branchMap.get(String(selectedBranchId));

  const branchRevenueSum = branchBreakdown.reduce((sum, b) => sum + b.revenue, 0);
  const categoryRevenueSum = categoryRows.reduce(
    (sum, row) => sum + pickNumber(row, REVENUE_KEYS),
    0
  );
  const branchCountSum = branchBreakdown.reduce((sum, b) => sum + b.trxCount, 0);

  const kpiRevenue = pickNumber(kpi, REVENUE_KEYS);
  const kpiCount = pickNumber(kpi, COUNT_KEYS);

  const totalRevenue = scopedBranch
    ? scopedBranch.revenue
    : kpiRevenue || branchRevenueSum || categoryRevenueSum;
  const count = scopedBranch ? scopedBranch.trxCount : kpiCount || branchCountSum;
  const avg = count > 0 ? Math.round(totalRevenue / count) : pickNumber(kpi, AVG_KEYS);

  return {
    summary: { totalRevenue, count, avg, alerts },
    branchBreakdown,
  };
}
