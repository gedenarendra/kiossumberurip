import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Package,
  Percent,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { apiClient } from '@/lib/api';
import { Stok, Prediksi } from '@/components/analytics/StockForecast';

const AMBER = '#d97706';
const EMERALD = '#059669';
const SLATE_DARK = '#18181b';
const SLATE_MUTED = '#e4e4e7';
const DONUT_COLORS = ['#18181b', '#d97706', '#059669', '#52525b', '#a1a1aa', '#e4e4e7'];

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const HARI_LENGKAP = {
  Sen: 'Senin',
  Sel: 'Selasa',
  Rab: 'Rabu',
  Kam: 'Kamis',
  Jum: 'Jumat',
  Sab: 'Sabtu',
  Min: 'Minggu',
};

const rp = (n) => `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
const ringkas = (n) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(n || 0);
const persen = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '0%');

const INPUT_CLASS =
  'h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400';

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getInitialFilter() {
  const today = new Date();
  return {
    from: `${today.getFullYear()}-01-01`,
    to: formatLocalDate(today),
    branch: '',
    category: '',
    type: '',
  };
}

const TABS = [
  { id: 'Penjualan', label: 'Penjualan', icon: BarChart3 },
  { id: 'Stok & restock', label: 'Stok & Restock', icon: Package },
  { id: 'Prediksi', label: 'Prediksi', icon: TrendingUp },
];

/* Komponen Kartu Standar Clean */
function Card({ title, subtitle, right, footer, children, className = '' }) {
  return (
    <section
      className={`flex flex-col rounded-2xl border border-zinc-200/80 bg-white ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-6 py-4">
        <div className="min-w-0">
          <h2 className="font-headline text-sm font-semibold tracking-tight text-zinc-900 sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{subtitle}</p>
          )}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>

      <div className="flex-1 px-6 py-5">{children}</div>

      {footer && (
        <div className="rounded-b-2xl border-t border-zinc-100 bg-zinc-50/70 px-6 py-3 text-xs leading-relaxed text-zinc-600">
          {footer}
        </div>
      )}
    </section>
  );
}

/* Kartu KPI Atas */
function KpiCard({ icon: Icon, label, value, caption, accent = false }) {
  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
        accent
          ? 'border-shell bg-shell text-on-shell'
          : 'border-zinc-200/80 bg-white text-zinc-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-medium ${
            accent ? 'text-shell-muted' : 'text-zinc-500'
          }`}
        >
          {label}
        </span>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
            accent ? 'bg-white/10 text-accent' : 'bg-zinc-100 text-zinc-600'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-4">
        <p
          className={`font-headline text-2xl font-bold tracking-tight tabular-nums ${
            accent ? 'text-accent' : 'text-zinc-900'
          }`}
        >
          {value}
        </p>
        <p
          className={`mt-1 text-xs ${
            accent ? 'text-shell-muted' : 'text-zinc-500'
          }`}
        >
          {caption}
        </p>
      </div>
    </div>
  );
}

/* Tooltip Bersih & Informatif */
function CleanTooltip({ active, payload, label, formatter, showMargin = false }) {
  if (!active || !payload?.length) return null;
  const omzetItem = payload.find((p) => p.dataKey === 'omzet');
  const labaItem = payload.find((p) => p.dataKey === 'laba');
  const marginPct =
    showMargin && omzetItem?.value
      ? ((labaItem?.value / omzetItem.value) * 100).toFixed(1)
      : null;

  return (
    <div className="min-w-44 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      {label && <p className="mb-2 border-b border-zinc-100 pb-1.5 font-semibold text-zinc-900">{label}</p>}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-zinc-900">
              {formatter ? formatter(entry.value) : entry.value}
            </span>
          </div>
        ))}
        {marginPct !== null && (
          <div className="flex items-center justify-between gap-4 border-t border-zinc-100 pt-1.5">
            <span className="text-zinc-500">Rasio Margin</span>
            <span className="font-semibold tabular-nums text-emerald-700">{marginPct}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

function MarginBadge({ value }) {
  if (value == null) return <span className="text-zinc-400">-</span>;
  const style =
    value >= 30
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
      : value >= 18
        ? 'bg-amber-50 text-amber-700 border-amber-200/70'
        : 'bg-zinc-100 text-zinc-600 border-zinc-200';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${style}`}
    >
      {value.toFixed(1)}%
    </span>
  );
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-zinc-200/70" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-zinc-200/70" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-80 rounded-2xl bg-zinc-200/60 lg:col-span-7" />
        <div className="h-80 rounded-2xl bg-zinc-200/60 lg:col-span-5" />
      </div>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [initialFilter] = useState(getInitialFilter);
  const [filter, setFilter] = useState(initialFilter);
  const [tab, setTab] = useState('Penjualan');
  const [reload, setReload] = useState(0);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [state, setState] = useState({ loading: true, data: null, error: '' });

  useEffect(() => {
    let aktif = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    apiClient
      .get('/dashboard/analytics', { params: filter })
      .then((res) => aktif && setState({ loading: false, data: res.data.data, error: '' }))
      .catch((err) => aktif && setState({ loading: false, data: null, error: err.message }));
    return () => {
      aktif = false;
    };
  }, [filter, reload]);

  const { loading, data, error } = state;
  const ubah = (key) => (e) => setFilter((f) => ({ ...f, [key]: e.target.value }));
  const hasActiveFilter =
    filter.from !== initialFilter.from ||
    filter.to !== initialFilter.to ||
    Boolean(filter.branch) ||
    Boolean(filter.category) ||
    Boolean(filter.type);
  const k = data?.kpi?.[0];

  /* Pengolahan Data & Narasi Otomatis */
  const analytics = useMemo(() => {
    if (!data) return null;

    const kpi = data.kpi?.[0] || {};
    const avgNota = kpi.transaksi ? kpi.omzet / kpi.transaksi : 0;

    // 1. Narasi Tren Mingguan
    const mingguan = data.mingguan || [];
    const avgMingguan = mingguan.length
      ? mingguan.reduce((s, m) => s + (m.omzet || 0), 0) / mingguan.length
      : 0;
    const mingguTerbaik = [...mingguan].sort((a, b) => (b.omzet || 0) - (a.omzet || 0))[0];
    const selisihTerbaik =
      mingguTerbaik && avgMingguan
        ? (((mingguTerbaik.omzet - avgMingguan) / avgMingguan) * 100).toFixed(0)
        : 0;

    // 2. Penggabungan Omzet + Margin per Kategori
    const marginMap = new Map((data.margin || []).map((m) => [m.label, m.nilai]));
    const kategoriSorted = [...(data.kategori || [])].sort((a, b) => b.nilai - a.nilai);
    const totalOmzetKat = kategoriSorted.reduce((s, x) => s + (x.nilai || 0), 0);
    const kategoriMatrix = kategoriSorted.map((item, idx) => ({
      label: item.label,
      omzet: item.nilai || 0,
      share: totalOmzetKat ? (item.nilai / totalOmzetKat) * 100 : 0,
      margin: marginMap.has(item.label) ? marginMap.get(item.label) : null,
      color: DONUT_COLORS[Math.min(idx, DONUT_COLORS.length - 1)],
    }));

    const donutTop = kategoriMatrix.slice(0, 5).map((k) => ({
      label: k.label,
      nilai: k.omzet,
      color: k.color,
    }));
    const donutRest = kategoriMatrix.slice(5).reduce((s, k) => s + k.omzet, 0);
    const donutData =
      donutRest > 0
        ? [...donutTop, { label: 'Lainnya', nilai: donutRest, color: '#e4e4e7' }]
        : donutTop;

    const topKatOmzet = kategoriMatrix[0];
    const topKatMargin = [...(data.margin || [])].sort((a, b) => b.nilai - a.nilai)[0];

    // 3. Produk Terlaris
    const produk = data.produk || [];
    const maxProduk = Math.max(...produk.map((p) => p.nilai || 0), 1);
    const totalTopProduk = produk.reduce((s, p) => s + (p.nilai || 0), 0);

    // 4. Pola Harian (Hari Kerja vs Akhir Pekan)
    const hariData = (data.hari || []).map((h) => ({
      dow: h.dow,
      label: HARI[h.dow - 1],
      nilai: h.nilai || 0,
    }));
    const avgHari = hariData.length
      ? hariData.reduce((s, h) => s + h.nilai, 0) / hariData.length
      : 0;
    const maxHari = Math.max(...hariData.map((h) => h.nilai), 0);
    const sortedHari = [...hariData].sort((a, b) => b.nilai - a.nilai);
    const hariRamai = sortedHari[0];
    const hariSepi = sortedHari[sortedHari.length - 1];

    const weekday = hariData.filter((h) => h.dow <= 5);
    const weekend = hariData.filter((h) => h.dow >= 6);
    const avgWeekday = weekday.length
      ? weekday.reduce((s, h) => s + h.nilai, 0) / weekday.length
      : 0;
    const avgWeekend = weekend.length
      ? weekend.reduce((s, h) => s + h.nilai, 0) / weekend.length
      : 0;
    const diffWeekendPct = avgWeekday
      ? (((avgWeekend - avgWeekday) / avgWeekday) * 100).toFixed(0)
      : null;

    // 5. Diskon & Kepatuhan
    const diskonSorted = [...(data.diskon || [])].sort((a, b) => b.nilai - a.nilai);
    const maxDiskon = Math.max(...diskonSorted.map((d) => d.nilai || 0), 1);
    const lewatCount = data.lewat?.[0]?.jumlah || 0;

    return {
      avgNota,
      mingguan,
      avgMingguan,
      mingguTerbaik,
      selisihTerbaik,
      totalOmzetKat,
      kategoriMatrix,
      donutData,
      topKatOmzet,
      topKatMargin,
      produk,
      maxProduk,
      totalTopProduk,
      hariData,
      avgHari,
      maxHari,
      hariRamai,
      hariSepi,
      diffWeekendPct,
      diskonSorted,
      maxDiskon,
      lewatCount,
    };
  }, [data]);

  const visibleProducts = showAllProducts
    ? analytics?.produk || []
    : (analytics?.produk || []).slice(0, 5);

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
                  onClick={() => setFilter(initialFilter)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setReload((n) => n + 1)}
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
              <label className="flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                <Calendar className="h-3 w-3" /> Dari Tanggal
              </label>
              <input
                type="date"
                aria-label="Dari tanggal"
                value={filter.from}
                onChange={ubah('from')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                <Calendar className="h-3 w-3" /> Sampai Tanggal
              </label>
              <input
                type="date"
                aria-label="Sampai tanggal"
                value={filter.to}
                onChange={ubah('to')}
                disabled={tab !== 'Penjualan'}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-500">Cabang</label>
              <select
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
              <label className="block text-[11px] font-medium text-zinc-500">Kategori</label>
              <select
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
              <label className="block text-[11px] font-medium text-zinc-500">Tipe Pelanggan</label>
              <select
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
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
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
          <>
            {/* 1. Ringkasan Eksekutif (4 KPI Cards Clean) */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                accent
                icon={Wallet}
                label="Total Pemasukan Bersih"
                value={rp(k.omzet)}
                caption={`Rata-rata ${rp(analytics.avgNota)} per transaksi`}
              />
              <KpiCard
                icon={TrendingUp}
                label="Laba Kotor (Sebelum Fee)"
                value={rp(k.laba)}
                caption={`Margin keuntungan bersih sebesar ${persen(k.laba, k.omzet)}`}
              />
              <KpiCard
                icon={Receipt}
                label="Total Transaksi Selesai"
                value={k.transaksi.toLocaleString('id-ID')}
                caption={
                  analytics.hariRamai
                    ? `Paling ramai di hari ${HARI_LENGKAP[analytics.hariRamai.label]}`
                    : 'Akumulasi struk pada periode terpilih'
                }
              />
              <KpiCard
                icon={Tag}
                label="Diskon Efektif"
                value={persen(k.diskon, k.gross)}
                caption={
                  analytics.lewatCount === 0
                    ? 'Seluruh diskon sesuai batas standar'
                    : `${analytics.lewatCount} item melebihi batas diskon`
                }
              />
            </div>

            {/* 2. Grafik Utama Lebar Penuh: Tren Mingguan */}
            <Card
              title="Pergerakan Pemasukan & Keuntungan Mingguan"
              subtitle="Perbandingan total omzet dan laba kotor dari minggu ke minggu."
              right={
                <div className="flex items-center gap-4 text-xs font-medium text-zinc-600">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Omzet
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                    Laba Kotor
                  </span>
                </div>
              }
              footer={
                analytics.mingguTerbaik ? (
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span>
                      <strong className="font-semibold text-zinc-800">Ringkasan Tren:</strong>{' '}
                      Rata-rata pemasukan mingguan berada di{' '}
                      <strong className="text-zinc-900">{rp(analytics.avgMingguan)}</strong>.
                      Performa tertinggi tercatat pada periode{' '}
                      <strong className="text-zinc-900">{analytics.mingguTerbaik.label}</strong>{' '}
                      sebesar{' '}
                      <strong className="text-zinc-900">{rp(analytics.mingguTerbaik.omzet)}</strong>{' '}
                      ({Number(analytics.selisihTerbaik) >= 0 ? `+${analytics.selisihTerbaik}%` : `${analytics.selisihTerbaik}%`}{' '}
                      dari rata-rata).
                    </span>
                  </div>
                ) : null
              }
            >
              <ResponsiveContainer width="100%" height={270}>
                <AreaChart
                  data={analytics.mingguan}
                  margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cleanOmzet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={AMBER} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={AMBER} stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="cleanLaba" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={EMERALD} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={EMERALD} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f4f4f5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#71717a', fontSize: 11 }}
                    minTickGap={36}
                    axisLine={{ stroke: '#e4e4e7' }}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={ringkas}
                    tick={{ fill: '#71717a', fontSize: 11 }}
                    width={52}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CleanTooltip formatter={rp} showMargin />} />
                  <Area
                    type="monotone"
                    dataKey="omzet"
                    name="Omzet"
                    stroke={AMBER}
                    strokeWidth={2.25}
                    fill="url(#cleanOmzet)"
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="laba"
                    name="Laba Kotor"
                    stroke={EMERALD}
                    strokeWidth={2.25}
                    fill="url(#cleanLaba)"
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            {/* 3. Baris Inti: Performa Kategori (Omzet + Margin digabung) & Produk Terlaris */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card
                className="lg:col-span-7"
                title="Kontribusi & Profitabilitas Kategori"
                subtitle="Perbandingan porsi pemasukan dan persentase margin keuntungan tiap kategori."
                footer={
                  analytics.topKatOmzet && analytics.topKatMargin ? (
                    <div className="flex items-start gap-2">
                      <Percent className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span>
                        <strong className="font-semibold text-zinc-800">Baca Cepat:</strong>{' '}
                        <strong className="text-zinc-900">{analytics.topKatOmzet.label}</strong>{' '}
                        menjadi penyumbang omzet terbesar ({analytics.topKatOmzet.share.toFixed(1)}
                        %), sementara margin keuntungan tertinggi berasal dari{' '}
                        <strong className="text-zinc-900">{analytics.topKatMargin.label}</strong> (
                        {analytics.topKatMargin.nilai.toFixed(1)}%).
                      </span>
                    </div>
                  ) : null
                }
              >
                <div className="grid items-center gap-6 md:grid-cols-[12.5rem_1fr]">
                  {/* Donut Chart */}
                  <div className="relative mx-auto h-48 w-48 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.donutData}
                          dataKey="nilai"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={82}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {analytics.donutData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CleanTooltip formatter={rp} />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] font-medium text-zinc-400">Total Kategori</span>
                      <span className="mt-0.5 font-headline text-base font-bold text-zinc-900 tabular-nums">
                        {ringkas(analytics.totalOmzetKat)}
                      </span>
                    </div>
                  </div>

                  {/* Matriks Tabel Omzet + Margin */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200/80 text-[11px] font-medium text-zinc-400">
                          <th className="pb-2 font-medium">Kategori</th>
                          <th className="pb-2 text-right font-medium">Omzet</th>
                          <th className="pb-2 text-right font-medium">Porsi</th>
                          <th className="pb-2 text-right font-medium">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {analytics.kategoriMatrix.map((row) => (
                          <tr key={row.label} className="hover:bg-zinc-50/70">
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                  style={{ backgroundColor: row.color }}
                                />
                                <span
                                  className="max-w-36 truncate font-medium text-zinc-800"
                                  title={row.label}
                                >
                                  {row.label}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-semibold tabular-nums text-zinc-900">
                              {ringkas(row.omzet)}
                            </td>
                            <td className="py-2.5 text-right tabular-nums text-zinc-500">
                              {row.share.toFixed(1)}%
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              <MarginBadge value={row.margin} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Card>

              {/* Top Produk dengan Toggle 5 / 10 */}
              <Card
                className="lg:col-span-5"
                title="Produk Penyumbang Omzet Tertinggi"
                subtitle="Daftar produk dengan nilai penjualan paling besar pada periode ini."
                right={
                  analytics.produk.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllProducts((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                    >
                      {showAllProducts ? (
                        <>
                          Ringkas (Top 5) <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Lihat semua ({analytics.produk.length}){' '}
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )
                }
                footer={
                  analytics.produk[0] ? (
                    <span>
                      <strong className="font-semibold text-zinc-800">Produk Juara:</strong>{' '}
                      {analytics.produk[0].label} menyumbang{' '}
                      <strong className="text-zinc-900">{rp(analytics.produk[0].nilai)}</strong>{' '}
                      atau{' '}
                      <strong className="text-zinc-900">
                        {persen(analytics.produk[0].nilai, analytics.totalTopProduk)}
                      </strong>{' '}
                      dari total omzet 10 produk terlaris.
                    </span>
                  ) : null
                }
              >
                <div className="space-y-4">
                  {visibleProducts.map((item, idx) => {
                    const widthPct = Math.max(4, Math.round((item.nilai / analytics.maxProduk) * 100));
                    return (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold tabular-nums ${
                                idx === 0
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-zinc-100 text-zinc-500'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span
                              className="truncate font-medium text-zinc-800"
                              title={item.label}
                            >
                              {item.label}
                            </span>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-zinc-900">
                            {rp(item.nilai)}
                          </span>
                        </div>

                        <div className="pl-7">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                idx === 0 ? 'bg-amber-500' : 'bg-zinc-800'
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

            {/* 4. Baris Operasional: Pola Harian & Kebijakan Diskon */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card
                className="lg:col-span-7"
                title="Pola Kepadatan Transaksi Harian"
                subtitle="Rata-rata jumlah transaksi per hari. Garis putus-putus menunjukkan rata-rata keseluruhan."
                right={
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    Rata-rata: {analytics.avgHari.toFixed(1)} trx/hari
                  </span>
                }
                footer={
                  analytics.hariRamai && analytics.hariSepi ? (
                    <span>
                      <strong className="font-semibold text-zinc-800">Pola Kunjungan:</strong>{' '}
                      Puncak kesibukan terjadi pada hari{' '}
                      <strong className="text-zinc-900">
                        {HARI_LENGKAP[analytics.hariRamai.label]}
                      </strong>{' '}
                      ({analytics.hariRamai.nilai.toFixed(1)} trx) dan paling lengang di hari{' '}
                      <strong className="text-zinc-900">
                        {HARI_LENGKAP[analytics.hariSepi.label]}
                      </strong>{' '}
                      ({analytics.hariSepi.nilai.toFixed(1)} trx).
                      {analytics.diffWeekendPct !== null && (
                        <>
                          {' '}
                          Secara rata-rata, akhir pekan{' '}
                          <strong className="text-zinc-900">
                            {Math.abs(Number(analytics.diffWeekendPct))}%{' '}
                            {Number(analytics.diffWeekendPct) >= 0 ? 'lebih ramai' : 'lebih sepi'}
                          </strong>{' '}
                          dibanding hari kerja.
                        </>
                      )}
                    </span>
                  ) : null
                }
              >
                <ResponsiveContainer width="100%" height={235}>
                  <BarChart
                    data={analytics.hariData}
                    margin={{ top: 24, right: 8, left: -18, bottom: 0 }}
                    barCategoryGap="28%"
                  >
                    <CartesianGrid stroke="#f4f4f5" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#52525b', fontSize: 12, fontWeight: 500 }}
                      axisLine={{ stroke: '#e4e4e7' }}
                      tickLine={false}
                      dy={6}
                    />
                    <YAxis
                      tick={{ fill: '#71717a', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#fafafa' }}
                      content={<CleanTooltip formatter={(v) => `${v.toFixed(1)} transaksi`} />}
                    />
                    {analytics.avgHari > 0 && (
                      <ReferenceLine
                        y={analytics.avgHari}
                        stroke="#a1a1aa"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                    )}
                    <Bar dataKey="nilai" name="Rata-rata" radius={[5, 5, 0, 0]} maxBarSize={34}>
                      {analytics.hariData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.nilai === analytics.maxHari ? AMBER : SLATE_MUTED}
                        />
                      ))}
                      <LabelList
                        dataKey="nilai"
                        position="top"
                        formatter={(v) => v.toFixed(1)}
                        style={{ fill: '#3f3f46', fontSize: 11, fontWeight: 600 }}
                        offset={8}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              {/* Kebijakan Diskon & Kepatuhan (Terpadu) */}
              <Card
                className="lg:col-span-5"
                title="Diskon Pelanggan & Kepatuhan"
                subtitle="Rata-rata potongan harga berdasarkan segmen pelanggan serta audit batas diskon."
                footer={
                  analytics.diskonSorted[0] ? (
                    <span>
                      <strong className="font-semibold text-zinc-800">Evaluasi Diskon:</strong>{' '}
                      Segmen{' '}
                      <strong className="text-zinc-900">{analytics.diskonSorted[0].label}</strong>{' '}
                      menerima rata-rata diskon tertinggi (
                      {analytics.diskonSorted[0].nilai.toFixed(2)}%).
                    </span>
                  ) : null
                }
              >
                <div className="flex h-full flex-col justify-between gap-6">
                  {/* List Bar Diskon per Segmen */}
                  <div className="space-y-3.5">
                    {analytics.diskonSorted.map((seg, idx) => {
                      const pctWidth = Math.max(
                        4,
                        Math.round(((seg.nilai || 0) / analytics.maxDiskon) * 100)
                      );
                      return (
                        <div key={seg.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-zinc-700">{seg.label}</span>
                            <span className="font-semibold tabular-nums text-zinc-900">
                              {seg.nilai.toFixed(2)}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                idx === 0 ? 'bg-zinc-900' : 'bg-zinc-400'
                              }`}
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Box Status Kepatuhan Batas Diskon */}
                  <div
                    className={`rounded-xl border p-4 ${
                      analytics.lewatCount > 0
                        ? 'border-amber-200 bg-amber-50/70'
                        : 'border-emerald-200/80 bg-emerald-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {analytics.lewatCount > 0 ? (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        ) : (
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              analytics.lewatCount > 0 ? 'text-amber-900' : 'text-emerald-900'
                            }`}
                          >
                            {analytics.lewatCount > 0
                              ? 'Ditemukan Diskon Melebihi Standar'
                              : 'Audit Batas Diskon Aman'}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] leading-relaxed ${
                              analytics.lewatCount > 0 ? 'text-amber-800/80' : 'text-emerald-800/80'
                            }`}
                          >
                            {analytics.lewatCount > 0
                              ? 'Beberapa transaksi diberi potongan melebihi ketentuan maksimum produk.'
                              : 'Tidak ada kasir yang memberikan potongan harga di atas batas produk.'}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`font-headline text-lg font-bold tabular-nums ${
                            analytics.lewatCount > 0 ? 'text-amber-900' : 'text-emerald-900'
                          }`}
                        >
                          {analytics.lewatCount.toLocaleString('id-ID')}
                        </span>
                        <span className="block text-[10px] font-medium text-zinc-500">
                          temuan
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}