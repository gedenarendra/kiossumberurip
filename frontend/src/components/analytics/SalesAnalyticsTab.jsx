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
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Percent,
  Receipt,
  ShieldCheck,
  Tag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Card,
  CleanTooltip,
  KpiCard,
  MarginBadge,
} from '@/components/analytics/AnalyticsPrimitives';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { HARI_LENGKAP, persen, ringkas } from '@/services/transaction/analyticsService';
import { formatRupiah } from '@/lib/utils';

const AMBER = '#d97706';
const EMERALD = '#059669';
const SLATE_MUTED = '#e4e4e7';

export function SalesAnalyticsTab({
  kpi: k,
  analytics,
  visibleProducts,
  showAllProducts,
  onToggleShowAllProducts,
}) {
  const isMobile = useIsMobile();
  return (
    <>
      {/* 1. Ringkasan Eksekutif (4 KPI Cards Clean) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          accent
          icon={Wallet}
          label="Total Pemasukan Bersih"
          value={formatRupiah(k.omzet)}
          caption={`Rata-rata ${formatRupiah(analytics.avgNota)} per transaksi`}
        />
        <KpiCard
          icon={TrendingUp}
          label="Laba Kotor (Sebelum Fee)"
          value={formatRupiah(k.laba)}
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
              <FileText aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>
                <strong className="font-semibold text-zinc-800">Ringkasan Tren:</strong> Rata-rata
                pemasukan mingguan berada di{' '}
                <strong className="text-zinc-900">{formatRupiah(analytics.avgMingguan)}</strong>.
                Performa tertinggi tercatat pada periode{' '}
                <strong className="text-zinc-900">{analytics.mingguTerbaik.label}</strong> sebesar{' '}
                <strong className="text-zinc-900">
                  {formatRupiah(analytics.mingguTerbaik.omzet)}
                </strong>{' '}
                (
                {Number(analytics.selisihTerbaik) >= 0
                  ? `+${analytics.selisihTerbaik}%`
                  : `${analytics.selisihTerbaik}%`}{' '}
                dari rata-rata).
              </span>
            </div>
          ) : null
        }
      >
        <ResponsiveContainer width="100%" height={270}>
          <AreaChart data={analytics.mingguan} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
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
            <Tooltip content={<CleanTooltip formatter={formatRupiah} showMargin />} />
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

      {/* 3. Baris Inti: Performa Kategori & Produk Terlaris */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card
          className="lg:col-span-7"
          title="Kontribusi & Profitabilitas Kategori"
          subtitle="Perbandingan porsi pemasukan dan persentase margin keuntungan tiap kategori."
          footer={
            analytics.topKatOmzet && analytics.topKatMargin ? (
              <div className="flex items-start gap-2">
                <Percent aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                <span>
                  <strong className="font-semibold text-zinc-800">Baca Cepat:</strong>{' '}
                  <strong className="text-zinc-900">{analytics.topKatOmzet.label}</strong> menjadi
                  penyumbang omzet terbesar ({analytics.topKatOmzet.share.toFixed(1)}
                  %), sementara margin keuntungan tertinggi berasal dari{' '}
                  <strong className="text-zinc-900">{analytics.topKatMargin.label}</strong> (
                  {analytics.topKatMargin.nilai.toFixed(1)}%).
                </span>
              </div>
            ) : null
          }
        >
          <div className="grid items-center gap-6 md:grid-cols-[12.5rem_1fr]">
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
                  <Tooltip content={<CleanTooltip formatter={formatRupiah} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-zinc-400">Total Kategori</span>
                <span className="mt-0.5 font-headline text-base font-bold text-zinc-900 tabular-nums">
                  {ringkas(analytics.totalOmzetKat)}
                </span>
              </div>
            </div>

            {isMobile ? (
              <div className="space-y-2">
                {analytics.kategoriMatrix.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50/60 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate font-medium text-zinc-800" title={row.label}>
                        {row.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="font-semibold text-zinc-900">{ringkas(row.omzet)}</span>
                      <span className="text-zinc-500">{row.share.toFixed(1)}%</span>
                      <MarginBadge value={row.margin} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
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
            )}
          </div>
        </Card>

        <Card
          className="lg:col-span-5"
          title="Produk Penyumbang Omzet Tertinggi"
          subtitle="Daftar produk dengan nilai penjualan paling besar pada periode ini."
          right={
            analytics.produk.length > 5 && (
              <button
                type="button"
                onClick={onToggleShowAllProducts}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
              >
                {showAllProducts ? (
                  <>
                    Ringkas (Top 5) <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Lihat semua ({analytics.produk.length}){' '}
                    <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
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
                <strong className="text-zinc-900">{formatRupiah(analytics.produk[0].nilai)}</strong>{' '}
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
                          idx === 0 ? 'bg-amber-500 text-white' : 'bg-zinc-100 text-zinc-500'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium text-zinc-800" title={item.label}>
                        {item.label}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-zinc-900">
                      {formatRupiah(item.nilai)}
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
              <Clock aria-hidden="true" className="h-3.5 w-3.5 text-zinc-400" />
              Rata-rata: {analytics.avgHari.toFixed(1)} trx/hari
            </span>
          }
          footer={
            analytics.hariRamai && analytics.hariSepi ? (
              <span>
                <strong className="font-semibold text-zinc-800">Pola Kunjungan:</strong> Puncak
                kesibukan terjadi pada hari{' '}
                <strong className="text-zinc-900">{HARI_LENGKAP[analytics.hariRamai.label]}</strong>{' '}
                ({analytics.hariRamai.nilai.toFixed(1)} trx) dan paling lengang di hari{' '}
                <strong className="text-zinc-900">{HARI_LENGKAP[analytics.hariSepi.label]}</strong>{' '}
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
              <YAxis tick={{ fill: '#71717a', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  <Cell key={idx} fill={entry.nilai === analytics.maxHari ? AMBER : SLATE_MUTED} />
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

        <Card
          className="lg:col-span-5"
          title="Diskon Pelanggan & Kepatuhan"
          subtitle="Rata-rata potongan harga berdasarkan segmen pelanggan serta audit batas diskon."
          footer={
            analytics.diskonSorted[0] ? (
              <span>
                <strong className="font-semibold text-zinc-800">Evaluasi Diskon:</strong> Segmen{' '}
                <strong className="text-zinc-900">{analytics.diskonSorted[0].label}</strong>{' '}
                menerima rata-rata diskon tertinggi ({analytics.diskonSorted[0].nilai.toFixed(2)}%).
              </span>
            ) : null
          }
        >
          <div className="flex h-full flex-col justify-between gap-6">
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
                    <AlertCircle
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    />
                  ) : (
                    <ShieldCheck
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    />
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
                  <span className="block text-[10px] font-medium text-zinc-500">temuan</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
