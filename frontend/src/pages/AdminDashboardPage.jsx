import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BarChart3,
  ExternalLink,
  LayoutGrid,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { PaginationBar } from "@/components/common/PaginationBar";
import { DashboardAnalyticsSection } from "@/components/dashboard/DashboardAnalyticsSection";
import { usePagination } from "@/hooks/ui/usePagination";
import { useAuth } from "@/context/auth/AuthContext";
import { useStore } from "@/context/store/StoreContext";
import { useToast } from "@/context/toast/ToastContext";
import { isMockApiEnabled } from "@/hooks/auth/sessionHelpers";
import {
  computeBranchBreakdown,
  computeDashboardSummary,
  mapBackendDashboardSummary,
} from "@/hooks/transaction/dashboardHooks";
import { cn, formatRupiah, getStockRiskBadgeClass } from "@/lib/utils";

const DS_EXPLORATION_URL =
  import.meta.env.VITE_DS_DASHBOARD_URL ||
  "https://sumber-urip-umkm-dashboard.streamlit.app/Eksplorasi_Interaktif";

function getDsExplorationUrl(baseUrl, returnUrl) {
  try {
    const url = new URL(baseUrl);
    if (returnUrl) {
      url.searchParams.set("return_url", returnUrl);
    }
    return url.toString();
  } catch {
    if (!returnUrl) return baseUrl;
    const sep = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${sep}return_url=${encodeURIComponent(returnUrl)}`;
  }
}

export function AdminDashboardPage() {
  const isMockMode = isMockApiEnabled();
  const { branches } = useAuth();
  const {
    transactions,
    items,
    dashboardAnalytics,
    loadDashboardAnalytics,
    createRestockFromRecommendations,
  } = useStore();
  const toast = useToast();
  const [selectedBranchId, setSelectedBranchId] = useState("all");
  const [isGeneratingDrafts, setIsGeneratingDrafts] = useState(false);

  const {
    summary: backendSummary,
    disclaimer: backendDisclaimer,
    restockRecommendations,
    demandForecast,
    isLoading: isLoadingBackend,
  } = dashboardAnalytics;

  useEffect(() => {
    if (isMockMode) return undefined;

    let cancelled = false;
    loadDashboardAnalytics(selectedBranchId).catch((err) => {
      if (!cancelled) {
        toast.error(
          err?.message || "Gagal memuat analitik dasbor dari backend.",
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isMockMode, selectedBranchId]);

  const handleGenerateDrafts = async () => {
    setIsGeneratingDrafts(true);
    try {
      const result = await createRestockFromRecommendations({
        branchId: selectedBranchId === "all" ? undefined : selectedBranchId,
        statusRestock: ["Habis"],
        skipExisting: true,
      });
      toast.success(
        `${result.created.length} draf restock otomatis dibuat (${result.skippedCount} dilewati).`,
      );
    } catch (err) {
      toast.error(err?.message || "Gagal membuat draf restock otomatis.");
    } finally {
      setIsGeneratingDrafts(false);
    }
  };

  const returnUrl = typeof window !== "undefined" ? window.location.href : "";
  const dsExplorationHref = getDsExplorationUrl(DS_EXPLORATION_URL, returnUrl);

  const mappedBackend =
    !isMockMode && backendSummary
      ? mapBackendDashboardSummary(backendSummary, branches, selectedBranchId)
      : null;

  const summary =
    mappedBackend?.summary ||
    computeDashboardSummary(transactions, items, branches, selectedBranchId);
  const branchBreakdown =
    mappedBackend?.branchBreakdown ||
    computeBranchBreakdown(branches, transactions, items);

  const {
    currentPage: alertPage,
    setPage: setAlertPage,
    paginatedItems: paginatedAlerts,
  } = usePagination(summary.alerts, 7);

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title="Dasbor Analitik Admin"
          description={
            isMockMode
              ? "Ringkasan transaksi dan status stok cabang (dihitung langsung dari data simulasi lokal)."
              : isLoadingBackend
                ? "Memuat ringkasan analitik dan prediksi dari backend API..."
                : "Ringkasan transaksi, stok cabang, rekomendasi restock, dan prediksi permintaan dari backend API."
          }
          actions={
            <div className="flex items-center gap-2">
              <label
                htmlFor="dashboard-branch-filter"
                className="text-xs font-semibold text-light-on-surface-variant"
              >
                Cakupan:
              </label>
              <select
                id="dashboard-branch-filter"
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="min-h-10 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-xs font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="all">Semua Cabang ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {/* Dashboard View Switcher */}
        <div
          aria-label="Navigasi Dasbor Admin"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-light-outline-variant bg-light-surface p-1"
        >
          <span
            aria-current="page"
            className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-shell px-3.5 py-1.5 text-xs font-semibold text-on-shell shadow-sm"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ringkasan Operasional</span>
          </span>
          <a
            href={dsExplorationHref}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-light-on-surface-variant transition-colors hover:bg-light-surface-container-low hover:text-light-on-surface"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Eksplorasi Interaktif (DS)</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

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
              <span className="rounded-full bg-shell-surface px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                {isMockMode ? "Simulasi Lokal" : "Backend API"}
              </span>
            </div>
            <div>
              <p className="text-xs text-shell-muted">Total Omzet</p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-on-shell">
                {formatRupiah(summary.totalRevenue)}
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-light-surface-container text-light-on-surface">
                <Receipt className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <p className="text-xs text-light-on-surface-variant">
                Jumlah Transaksi
              </p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-light-on-surface">
                {summary.count}
              </p>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant">
                Nota selesai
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
              <p className="text-xs text-light-on-surface-variant">
                Rata-rata per Nota
              </p>
              <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-light-on-surface">
                {formatRupiah(summary.avg)}
              </p>
              <p className="mt-0.5 text-[11px] text-light-on-surface-variant">
                Per transaksi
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
              <p className="text-xs text-light-on-surface-variant">
                Stok Kritis &amp; Waspada
              </p>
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
          <section className="rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-sm lg:col-span-6">
            <h2 className="font-headline text-base font-bold text-light-on-surface">
              Performa per Cabang
            </h2>
            <p className="mt-0.5 text-xs text-light-on-surface-variant">
              Perbandingan omzet, jumlah nota, dan item kritis di setiap gerai.
            </p>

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
                    <tr
                      key={row.id}
                      className="hover:bg-light-surface-container-low"
                    >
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
                            "rounded-full px-2.5 py-0.5 font-semibold",
                            row.criticalCount > 0
                              ? "bg-light-error-container text-light-on-error-container"
                              : "bg-success-container text-on-success-container",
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
          </section>

          {/* Actionable Low Stock Alerts */}
          <section className="rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-sm lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-base font-bold text-light-on-surface">
                  Stok Perlu Perhatian
                </h2>
                <p className="mt-0.5 text-xs text-light-on-surface-variant">
                  Suku cadang yang menyentuh batas minimum cabang.
                </p>
              </div>
              <Link
                to="/admin/restock"
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-xs font-semibold text-light-primary hover:bg-light-surface-container"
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
                        <p className="text-[11px] text-light-on-surface-variant">
                          {alert.branchName} • Min: {alert.minStock}{" "}
                          {alert.unit}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize tabular-nums",
                          getStockRiskBadgeClass(alert.risk),
                        )}
                      >
                        {alert.risk === "kritis" && (
                          <AlertTriangle
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        )}
                        {alert.risk} ({alert.stock})
                      </span>
                    </li>
                  ))}
                </ul>
                <PaginationBar
                  className="mt-4 rounded-xl border"
                  totalItems={summary.alerts.length}
                  itemsPerPage={7}
                  currentPage={alertPage}
                  onPageChange={setAlertPage}
                  itemLabel="peringatan stok"
                  ariaLabel="Navigasi halaman peringatan stok"
                />
              </>
            )}
          </section>
        </div>

        {!isMockMode && (
          <DashboardAnalyticsSection
            backendSummary={backendSummary}
            disclaimer={backendDisclaimer}
            restockRecommendations={restockRecommendations}
            demandForecast={demandForecast}
            onGenerateRestockDrafts={handleGenerateDrafts}
            isGeneratingDrafts={isGeneratingDrafts}
          />
        )}
      </div>
    </Layout>
  );
}
