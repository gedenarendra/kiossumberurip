import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { exportRowsToCsv } from '@/lib/csv';

const KOLOM = ['cabang', 'produk', 'status', 'stok', 'rop', 'pesan'];
const JUDUL = ['Cabang', 'Produk', 'Status', 'Stok', 'Titik pesan', 'Saran pesan'];
const STATUS_SUMMARY_KEYS = ['Habis', 'Restock segera', 'Waspada'];
const BOX = 'rounded-xl border border-light-outline-variant bg-white p-4';

export function Stok({ rows }) {
  const isMobile = useIsMobile();
  if (!rows.length) return <p className="text-sm">Semua stok aman.</p>;
  return (
    <section className={BOX}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>
          {STATUS_SUMMARY_KEYS.map(
            (s) => `${s}: ${rows.filter((r) => r.status === s).length}`
          ).join(', ')}
        </p>
        <button
          type="button"
          onClick={() =>
            exportRowsToCsv({
              headers: JUDUL,
              keys: KOLOM,
              rows,
              filename: 'rekomendasi_restock.csv',
            })
          }
          className="font-semibold underline"
        >
          Unduh CSV
        </button>
      </div>
      {isMobile ? (
        <div className="max-h-[60vh] space-y-2.5 overflow-y-auto">
          {rows.map((r) => (
            <article
              key={`${r.cabang}-${r.produk}`}
              className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-light-on-surface">{r.produk}</p>
                  <p className="mt-0.5 text-light-on-surface-variant">{r.cabang}</p>
                </div>
                <span className="shrink-0 rounded-full border border-light-outline-variant bg-white px-2 py-0.5 text-[11px] font-semibold">
                  {r.status}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-light-outline-variant pt-2 tabular-nums">
                <div>
                  <span className="block text-[10px] text-light-on-surface-variant">Stok</span>
                  <strong className="text-light-on-surface">{r.stok}</strong>
                </div>
                <div>
                  <span className="block text-[10px] text-light-on-surface-variant">
                    Titik pesan
                  </span>
                  <strong className="text-light-on-surface">{r.rop}</strong>
                </div>
                <div>
                  <span className="block text-[10px] text-light-on-surface-variant">
                    Saran pesan
                  </span>
                  <strong className="text-light-on-surface">{r.pesan}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white">
              <tr>
                {JUDUL.map((j) => (
                  <th key={j} className="p-2">
                    {j}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={`${r.cabang}-${r.produk}`}
                  className="border-t border-light-outline-variant"
                >
                  {KOLOM.map((k) => (
                    <td key={k} className="p-2">
                      {r[k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Prediksi({ rows }) {
  const depan = rows.at(-1);
  if (!depan) return <p className="text-sm">Data mingguan belum cukup untuk prediksi.</p>;
  return (
    <section className={BOX}>
      <p className="mb-3 text-sm">
        Perkiraan unit terjual minggu {depan.label}: <strong>{Math.round(depan.prediksi)}</strong>{' '}
        (rata-rata 4 minggu terakhir)
      </p>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={rows}>
          <CartesianGrid strokeOpacity={0.2} vertical={false} />
          <XAxis dataKey="label" fontSize={11} minTickGap={40} />
          <YAxis fontSize={11} />
          <Tooltip formatter={(v) => Math.round(v)} />
          <Legend />
          <Line dataKey="aktual" name="Aktual" stroke="#27272a" dot={false} />
          <Line
            dataKey="prediksi"
            name="Prediksi"
            stroke="#d97706"
            strokeDasharray="5 4"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </section>
  );
}
