import { PaginationBar } from "@/components/common/PaginationBar";
import { usePagination } from "@/hooks/ui/usePagination";
import { formatRupiah } from "@/lib/utils";

const CURRENCY_KEY_RE =
  /(penjualan|omzet|revenue|margin|profit|diskon|discount|cost|modal|harga|total_rp)/i;

function formatHeaderLabel(key) {
  return String(key || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatCellValue(key, value) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (
    typeof value === "number" ||
    (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value))
  ) {
    const num = Number(value);
    if (CURRENCY_KEY_RE.test(key)) {
      return formatRupiah(num);
    }
    return Number.isInteger(num) ? num.toLocaleString("id-ID") : num.toFixed(2);
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function AutoSummaryCard({ title, subtitle, data, itemLabel = "baris" }) {
  const isArray = Array.isArray(data);
  const rows = isArray ? data : [];
  const { currentPage, setPage, paginatedItems } = usePagination(rows, 7);

  // Render key-value grid if backend returned a summary object instead of an array
  if (!isArray && data && typeof data === "object") {
    const entries = Object.entries(data);
    return (
      <section className="min-w-0 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
        <h3 className="font-headline text-sm font-bold text-light-on-surface">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-light-on-surface-variant">
            {subtitle}
          </p>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {entries.map(([key, val]) => (
            <div
              key={key}
              className="min-w-0 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3"
            >
              <dt className="truncate text-[11px] font-medium text-light-on-surface-variant">
                {formatHeaderLabel(key)}
              </dt>
              <dd className="mt-1 wrap-break-word font-headline text-sm font-bold tabular-nums text-light-on-surface">
                {formatCellValue(key, val)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <section className="overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm">
      <div className="p-5 pb-3">
        <h3 className="font-headline text-sm font-bold text-light-on-surface">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-light-on-surface-variant">
            {subtitle}
          </p>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="px-5 pb-5 text-xs text-light-on-surface-variant">
          Belum ada data tersedia.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto px-5 pb-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-light-outline-variant font-semibold text-light-on-surface-variant">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="whitespace-nowrap py-2 pr-4">
                      {formatHeaderLabel(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedItems.map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-light-surface-container-low"
                  >
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-light-on-surface"
                      >
                        {formatCellValue(col, row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={rows.length}
            itemsPerPage={7}
            currentPage={currentPage}
            onPageChange={setPage}
            itemLabel={itemLabel}
          />
        </>
      )}
    </section>
  );
}

export function DashboardSummaryTables({ backendSummary }) {
  if (!backendSummary) return null;

  const normalizedKpi = Array.isArray(backendSummary.kpi)
    ? backendSummary.kpi[0] || null
    : backendSummary.kpi;

  return (
    <div className="space-y-6">
      {normalizedKpi && (
        <AutoSummaryCard
          title="Ringkasan KPI Backend"
          subtitle="Seluruh metrik KPI mentah dari endpoint /dashboard/summary."
          data={normalizedKpi}
          itemLabel="metrik"
        />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AutoSummaryCard
          title="Penjualan per Kategori"
          subtitle="Rekap omzet & unit terjual tiap kategori."
          data={backendSummary.penjualan_per_kategori}
          itemLabel="kategori"
        />
        <AutoSummaryCard
          title="Margin per Kategori"
          subtitle="Perbandingan biaya modal & margin keuntungan tiap kategori."
          data={backendSummary.margin_per_kategori}
          itemLabel="kategori"
        />
      </div>

      <AutoSummaryCard
        title="Produk Teratas"
        subtitle="Daftar produk dengan penjualan tertinggi."
        data={backendSummary.produk_teratas}
        itemLabel="produk"
      />

      <AutoSummaryCard
        title="Diskon per Jenis Pelanggan & Kategori"
        subtitle="Distribusi potongan harga berdasarkan tipe pelanggan."
        data={backendSummary.diskon_per_jenis_pelanggan_kategori}
        itemLabel="baris diskon"
      />

      <AutoSummaryCard
        title="Penjualan per Cabang & Bulan"
        subtitle="Tren penjualan bulanan untuk masing-masing cabang."
        data={backendSummary.penjualan_per_cabang_bulan}
        itemLabel="periode cabang"
      />

      <AutoSummaryCard
        title="Ringkasan Restock"
        subtitle="Rekap status stok dan kebutuhan pengadaan."
        data={backendSummary.ringkasan_restock}
        itemLabel="ringkasan"
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AutoSummaryCard
          title="Perbandingan Model Prediksi Permintaan"
          subtitle="Evaluasi akurasi model forecasting permintaan."
          data={backendSummary.perbandingan_model_prediksi}
          itemLabel="model"
        />
        <AutoSummaryCard
          title="Perbandingan Model Risiko Stok"
          subtitle="Evaluasi klasifikasi risiko stok kritis/waspada/aman."
          data={backendSummary.perbandingan_model_risiko_stok}
          itemLabel="model"
        />
      </div>
    </div>
  );
}
