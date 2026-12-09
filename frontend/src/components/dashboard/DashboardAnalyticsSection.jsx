import { Sparkles } from 'lucide-react';
import { PaginationBar } from '@/components/common/PaginationBar';
import { DashboardSummaryTables } from '@/components/dashboard/DashboardSummaryTables';
import { usePagination } from '@/hooks/ui/usePagination';
import { getStockRiskBadgeClass, cn } from '@/lib/utils';

export function DashboardAnalyticsSection({
  backendSummary,
  disclaimer,
  restockRecommendations,
  demandForecast,
  onGenerateRestockDrafts,
  isGeneratingDrafts,
}) {
  const {
    currentPage: recPage,
    setPage: setRecPage,
    paginatedItems: paginatedRecommendations,
  } = usePagination(restockRecommendations, 7);

  const {
    currentPage: forecastPage,
    setPage: setForecastPage,
    paginatedItems: paginatedForecast,
  } = usePagination(demandForecast, 7);

  if (!backendSummary && restockRecommendations.length === 0 && demandForecast.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {disclaimer && (
        <div className="rounded-xl border border-warning/30 bg-warning-container px-4 py-2.5 text-xs font-medium text-on-warning-container">
          {disclaimer}
        </div>
      )}

      <DashboardSummaryTables backendSummary={backendSummary} />

      {/* Rekomendasi Restock AI & Prediksi Permintaan */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-4">
            <div>
              <h2 className="font-headline text-base font-bold text-light-on-surface">
                Rekomendasi Restock (Prediksi Risiko)
              </h2>
              <p className="mt-0.5 text-xs text-light-on-surface-variant">
                Dari endpoint <code>/dashboard/restock-recommendations</code>.
              </p>
            </div>
            {restockRecommendations.length > 0 && (
              <button
                type="button"
                disabled={isGeneratingDrafts}
                onClick={onGenerateRestockDrafts}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-light-primary px-3 py-1.5 text-xs font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isGeneratingDrafts ? 'Membuat Draf...' : 'Buat Draf Otomatis'}</span>
              </button>
            )}
          </div>

          {restockRecommendations.length === 0 ? (
            <p className="px-6 pb-6 text-xs text-light-on-surface-variant">
              Tidak ada rekomendasi restock saat ini.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto px-6 pb-4">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-light-outline-variant font-semibold text-light-on-surface-variant">
                    <tr>
                      <th className="py-2 pr-3">Produk &amp; Cabang</th>
                      <th className="px-2 py-2 text-right">Stok</th>
                      <th className="px-2 py-2 text-right">Saran Pesan</th>
                      <th className="py-2 pl-2 text-right">Risiko</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {paginatedRecommendations.map((rec, idx) => {
                      const riskLower = String(rec.risiko_stok || '').toLowerCase();
                      const riskBadge = riskLower.includes('kritis')
                        ? 'kritis'
                        : riskLower.includes('waspada')
                          ? 'waspada'
                          : 'aman';
                      return (
                        <tr key={`${rec.branch_id}-${rec.product_id}-${idx}`}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-light-on-surface">{rec.product_name}</p>
                            <p className="text-[11px] text-light-on-surface-variant">
                              {rec.branch_name} • {rec.category}
                            </p>
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-light-on-surface-variant">
                            {rec.stok_sekarang}
                          </td>
                          <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-light-on-surface">
                            +{rec.saran_jumlah_pesan}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                                getStockRiskBadgeClass(riskBadge)
                              )}
                            >
                              {rec.risiko_stok}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                totalItems={restockRecommendations.length}
                itemsPerPage={7}
                currentPage={recPage}
                onPageChange={setRecPage}
                itemLabel="rekomendasi"
                ariaLabel="Navigasi halaman rekomendasi restock"
              />
            </>
          )}
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm lg:col-span-5">
          <div className="p-6 pb-4">
            <h2 className="font-headline text-base font-bold text-light-on-surface">
              Prediksi Permintaan Mingguan
            </h2>
            <p className="mt-0.5 text-xs text-light-on-surface-variant">
              Dari endpoint <code>/dashboard/demand-forecast</code>.
            </p>
          </div>
          {demandForecast.length === 0 ? (
            <p className="px-6 pb-6 text-xs text-light-on-surface-variant">
              Belum ada data prediksi permintaan.
            </p>
          ) : (
            <>
              <ul className="space-y-2.5 px-6 pb-4">
                {paginatedForecast.map((row, idx) => (
                  <li
                    key={`${row.branch_id}-${row.category}-${row.week_start}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-light-on-surface">
                        {row.category} • {row.branch_name}
                      </p>
                      <p className="text-[11px] text-light-on-surface-variant">
                        Minggu {row.week_start} ({row.model})
                      </p>
                    </div>
                    <span className="shrink-0 font-headline font-bold tabular-nums text-light-primary">
                      {row.forecast_units} unit
                    </span>
                  </li>
                ))}
              </ul>
              <PaginationBar
                totalItems={demandForecast.length}
                itemsPerPage={7}
                currentPage={forecastPage}
                onPageChange={setForecastPage}
                itemLabel="prediksi"
                ariaLabel="Navigasi halaman prediksi permintaan"
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
