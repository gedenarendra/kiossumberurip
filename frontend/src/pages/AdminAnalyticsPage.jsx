import {
  AlertCircle,
  BarChart3,
  Calendar,
  Package,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { Stok, Prediksi } from '@/components/analytics/StockForecast';
import { LoadingSkeleton } from '@/components/analytics/AnalyticsPrimitives';
import { SalesAnalyticsTab } from '@/components/analytics/SalesAnalyticsTab';
import { useAdminAnalytics } from '@/hooks/analytics/useAdminAnalytics';

const INPUT_CLASS =
  'h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400';

const TABS = [
  { id: 'Penjualan', label: 'Penjualan', icon: BarChart3 },
  { id: 'Stok & restock', label: 'Stok & Restock', icon: Package },
  { id: 'Prediksi', label: 'Prediksi', icon: TrendingUp },
];

export function AdminAnalyticsPage() {
  const {
    filter,
    tab,
    setTab,
    showAllProducts,
    setShowAllProducts,
    loading,
    data,
    error,
    analytics,
    visibleProducts,
    hasActiveFilter,
    handleFilterChange: ubah,
    resetFilter,
    triggerReload,
  } = useAdminAnalytics();

  const k = data?.kpi?.[0];

  return (
    <Layout>
      <div className="flex w-full flex-col gap-6 pb-12">
        {/* Top Bar: Judul + Navigasi Tab */}
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 xl:flex-row xl:items-end">
          <PageHeader
            title="Analitik Lanjutan"
            description="Laporan performa penjualan, kontribusi kategori, dan perilaku transaksi."
          />

          <div
            role="tablist"
            className="inline-flex w-fit rounded-xl border border-zinc-200 bg-zinc-100/80 p-1"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    active
                      ? 'bg-shell text-accent shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Slim Filter Toolbar */}
        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-600">
              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" />
              <span>Filter Laporan</span>
              {tab !== 'Penjualan' && (
                <span className="rounded-md bg-zinc-200/70 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                  Hanya filter cabang yang berlaku pada tab ini
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilter}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={triggerReload}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Perbarui
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label
                htmlFor="analytics-filter-from"
                className="flex items-center gap-1 text-[11px] font-medium text-zinc-500"
              >
                <Calendar aria-hidden="true" className="h-3 w-3" /> Dari Tanggal
              </label>
              <input
                id="analytics-filter-from"
                type="date"
                aria-label="Dari tanggal"
                value={filter.from}
                onChange={ubah('from')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="analytics-filter-to"
                className="flex items-center gap-1 text-[11px] font-medium text-zinc-500"
              >
                <Calendar aria-hidden="true" className="h-3 w-3" /> Sampai Tanggal
              </label>
              <input
                id="analytics-filter-to"
                type="date"
                aria-label="Sampai tanggal"
                value={filter.to}
                onChange={ubah('to')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="analytics-filter-branch"
                className="block text-[11px] font-medium text-zinc-500"
              >
                Cabang
              </label>
              <select
                id="analytics-filter-branch"
                aria-label="Filter cabang"
                value={filter.branch}
                onChange={ubah('branch')}
                className={INPUT_CLASS}
              >
                <option value="">Semua cabang</option>
                {data?.cabang.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="analytics-filter-category"
                className="block text-[11px] font-medium text-zinc-500"
              >
                Kategori
              </label>
              <select
                id="analytics-filter-category"
                aria-label="Semua kategori"
                value={filter.category}
                onChange={ubah('category')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              >
                <option value="">Semua kategori</option>
                {data?.opsi.kategori?.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="analytics-filter-type"
                className="block text-[11px] font-medium text-zinc-500"
              >
                Tipe Pelanggan
              </label>
              <select
                id="analytics-filter-type"
                aria-label="Semua pelanggan"
                value={filter.type}
                onChange={ubah('type')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              >
                <option value="">Semua pelanggan</option>
                {data?.opsi.tipe?.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Status States */}
        {loading && <LoadingSkeleton />}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Gagal memuat data analitik</p>
              <p className="mt-0.5 text-xs text-red-700">
                {error} — Pastikan backend aktif dan{' '}
                <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono">
                  VITE_USE_MOCK_API=false
                </code>
                .
              </p>
            </div>
          </div>
        )}

        {/* Tab Lain */}
        {!loading && data && tab === 'Stok & restock' && <Stok rows={data.stok} />}
        {!loading && data && tab === 'Prediksi' && <Prediksi rows={data.prediksi} />}

        {/* Empty State */}
        {!loading && data && tab === 'Penjualan' && !k?.transaksi && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white py-16 text-center">
            <BarChart3 className="mb-3 h-10 w-10 text-zinc-300" />
            <h3 className="text-sm font-semibold text-zinc-900">Belum ada data transaksi</h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">
              Tidak ditemukan transaksi yang cocok dengan filter saat ini. Coba perluas rentang
              tanggal atau pilih semua cabang.
            </p>
          </div>
        )}

        {/* Konten Utama Tab Penjualan */}
        {!loading && data && analytics && tab === 'Penjualan' && k?.transaksi > 0 && (
          <SalesAnalyticsTab
            kpi={k}
            analytics={analytics}
            visibleProducts={visibleProducts}
            showAllProducts={showAllProducts}
            onToggleShowAllProducts={() => setShowAllProducts((v) => !v)}
          />
        )}
      </div>
    </Layout>
  );
}