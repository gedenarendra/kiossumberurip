import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  FileSpreadsheet,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { PaginationBar } from '@/components/common/PaginationBar';
import { ImportSalesModal } from '@/components/transactions/ImportSalesModal';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { usePagination } from '@/hooks/ui/usePagination';
import { useAuth } from '@/context/auth/useAuth';
import { useStore } from '@/context/store/useStore';
import { useToast } from '@/context/toast/useToast';
import {
  computeBranchBreakdown,
  computeDashboardSummary,
  mapBackendDashboardSummary,
} from '@/services/transaction/dashboardService';
import { cn, formatRupiah, getStockRiskBadgeClass } from '@/lib/utils';

export function AdminDashboardPage() {
  const { branches, activeBranch } = useAuth();
  const { transactions, items, dashboardAnalytics, loadDashboardAnalytics } = useStore();
  const isMobile = useIsMobile();
  const toast = useToast();
  const [scope, setScope] = useState('all');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const selectedBranchId = scope === 'active' && activeBranch ? String(activeBranch.id) : 'all';

  const { summary: backendSummary, isLoading: isLoadingBackend } = dashboardAnalytics;

  useEffect(() => {
    let cancelled = false;
    loadDashboardAnalytics(selectedBranchId).catch((err) => {
      if (!cancelled) {
        toast.error(err?.message || 'Gagal memuat analitik dasbor dari backend.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedBranchId, loadDashboardAnalytics, toast]);

  const mappedBackend = backendSummary
    ? mapBackendDashboardSummary(backendSummary, branches, selectedBranchId)
    : null;

  const summary =
    mappedBackend?.summary ||
    computeDashboardSummary(transactions, items, branches, selectedBranchId);
  const branchBreakdown =
    mappedBackend?.branchBreakdown || computeBranchBreakdown(branches, transactions, items);

  const alertsPerPage = isMobile ? 4 : 7;

  const {
    currentPage: alertPage,
    setPage: setAlertPage,
    paginatedItems: paginatedAlerts,
  } = usePagination(summary.alerts, alertsPerPage);

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title="Dasbor Analitik Admin"
          description={
            isLoadingBackend
              ? 'Memuat ringkasan keseluruhan penjualan...'
              : 'Ringkasan keseluruhan penjualan, performa cabang, dan peringatan stok.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-light-outline-variant bg-light-surface px-3.5 py-2 text-xs font-semibold text-light-on-surface shadow-xs transition-colors hover:bg-light-surface-container"
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Import Excel (.xlsx)
              </button>
              <label
                htmlFor="dashboard-branch-filter"
                className="text-xs font-semibold text-light-on-surface-variant"
              >
                Cakupan:
              </label>
              <select
                id="dashboard-branch-filter"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="min-h-10 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-xs font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="all">Semua Cabang ({branches.length})</option>
                {activeBranch && <option value="active">{activeBranch.name}</option>}
              </select>
            </div>
          }
        />

        {/* Top 4 KPI Cards (1st Dark Contrast Shell Card, Rest Crisp White) */}
        <section
          aria-label="Ringkasan Metrik Utama"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <article className="flex flex-col justify-between gap-4 rounded-2xl bg-shell p-5 text-on-shell shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-shell-surface text-accent">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <p className="text-xs text-shell-muted">Total Omzet Keseluruhan</p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-on-shell">
                {formatRupiah(summary.totalRevenue)}
              </p>
              <p className="mt-0.5 text-[11px] text-shell-muted">Akumulasi seluruh periode</p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-light-surface-container text-light-on-surface">
                <Receipt className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <p className="text-xs text-light-on-surface-variant">Total Transaksi Keseluruhan</p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-light-on-surface">
                {summary.count}
              </p>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant">
                Nota selesai seluruh periode
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-light-secondary-container text-light-on-secondary-container">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <p className="text-xs text-light-on-surface-variant">Rata-rata per Transaksi</p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-light-on-surface">
                {formatRupiah(summary.avg)}
              </p>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant">
                Dari keseluruhan nota selesai
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-container text-on-warning-container">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <p className="text-xs text-light-on-surface-variant">Stok Kritis &amp; Waspada</p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-warning">
                {summary.alerts.length}
              </p>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant">
                Item di bawah ambang
              </p>
            </div>
          </article>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Branch Performance Table */}
          <section className="min-w-0 rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm sm:p-6 lg:col-span-6">
            <h2 className="font-headline text-base font-bold text-light-on-surface">
              Performa per Cabang
            </h2>
            <p className="mt-0.5 text-xs text-light-on-surface-variant">
              Akumulasi keseluruhan omzet, jumlah nota, dan item kritis di setiap gerai.
            </p>

            {isMobile ? (
              <div className="mt-4 space-y-2.5">
                {branchBreakdown.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-xs font-semibold text-light-on-surface">
                        {row.name}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums',
                          row.criticalCount > 0
                            ? 'bg-light-error-container text-light-on-error-container'
                            : 'bg-success-container text-on-success-container'
                        )}
                      >
                        Kritis: {row.criticalCount}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-light-on-surface-variant">
                      <span className="tabular-nums">{row.trxCount} nota</span>
                      <span className="font-semibold tabular-nums text-light-on-surface">
                        {formatRupiah(row.revenue)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-light-outline-variant text-xs font-semibold text-light-on-surface-variant">
                    <tr>
                      <th className="py-2.5 pr-3">Cabang</th>
                      <th className="px-3 py-2.5 text-right">Nota</th>
                      <th className="px-3 py-2.5 text-right">Omzet</th>
                      <th className="py-2.5 pl-3 text-right">Kritis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant text-xs">
                    {branchBreakdown.map((row) => (
                      <tr key={row.id} className="hover:bg-light-surface-container-low">
                        <td className="py-3 pr-3 font-semibold text-light-on-surface">
                          {row.name}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-light-on-surface-variant">
                          {row.trxCount}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-light-on-surface">
                          {formatRupiah(row.revenue)}
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 font-semibold',
                              row.criticalCount > 0
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-success-container text-on-success-container'
                            )}
                          >
                            {row.criticalCount}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Actionable Low Stock Alerts */}
          <section className="min-w-0 rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm sm:p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline text-base font-bold text-light-on-surface">
                  Stok Perlu Perhatian
                </h2>
                <p className="mt-0.5 text-xs text-light-on-surface-variant">
                  Suku cadang yang menyentuh batas minimum cabang.
                </p>
              </div>
              <Link
                to="/admin/restock"
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-xs font-semibold text-light-primary hover:bg-light-surface-container"
              >
                <span>Buat Restock</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {summary.alerts.length === 0 ? (
              <EmptyState
                className="mt-4 bg-light-surface-container-low p-6"
                title="Semua stok berada di batas aman."
                description="Tidak ada suku cadang yang perlu pengadaan ulang saat ini."
              />
            ) : (
              <>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {paginatedAlerts.map((alert) => (
                    <li
                      key={alert.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-light-on-surface">
                          {alert.itemName}
                        </p>
                        <p className="truncate text-[11px] text-light-on-surface-variant">
                          {alert.branchName} • Min: {alert.minStock} {alert.unit}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize tabular-nums',
                          getStockRiskBadgeClass(alert.risk)
                        )}
                      >
                        {alert.risk === 'kritis' && (
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        )}
                        {alert.risk} ({alert.stock})
                      </span>
                    </li>
                  ))}
                </ul>
                <PaginationBar
                  className="mt-4 rounded-xl border"
                  totalItems={summary.alerts.length}
                  itemsPerPage={alertsPerPage}
                  currentPage={alertPage}
                  onPageChange={setAlertPage}
                  itemLabel="peringatan stok"
                  ariaLabel="Navigasi halaman peringatan stok"
                />
              </>
            )}
          </section>
        </div>
      </div>
      <ImportSalesModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        branchScopeId={selectedBranchId}
      />
    </Layout>
  );
}
