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
import { exportRowsToCsv } from '@/lib/csv';

const KOLOM = ['cabang', 'produk', 'status', 'stok', 'rop', 'pesan'];
const JUDUL = ['Cabang', 'Produk', 'Status', 'Stok', 'Titik pesan', 'Saran pesan'];
const STATUS_SUMMARY_KEYS = ['Habis', 'Restock segera', 'Waspada'];
const BOX = 'rounded-xl border border-light-outline-variant bg-white p-4';

export function Stok({ rows }) {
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
              <tr key={`${r.cabang}-${r.produk}`} className="border-t border-light-outline-variant">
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
