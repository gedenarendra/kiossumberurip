export const DONUT_COLORS = ['#18181b', '#d97706', '#059669', '#52525b', '#a1a1aa', '#e4e4e7'];

export const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const HARI_LENGKAP = {
  Sen: 'Senin',
  Sel: 'Selasa',
  Rab: 'Rabu',
  Kam: 'Kamis',
  Jum: 'Jumat',
  Sab: 'Sabtu',
  Min: 'Minggu',
};

export const rp = (n) => `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
export const ringkas = (n) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(n || 0);
export const persen = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '0%');

export function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitialAnalyticsFilter() {
  const today = new Date();
  return {
    from: `${today.getFullYear()}-01-01`,
    to: formatLocalDate(today),
    branch: '',
    category: '',
    type: '',
  };
}

export function processAnalyticsData(data) {
  if (!data) return null;

  const kpi = data.kpi?.[0] || {};
  const avgNota = kpi.transaksi ? kpi.omzet / kpi.transaksi : 0;

  const mingguan = data.mingguan || [];
  const avgMingguan = mingguan.length
    ? mingguan.reduce((s, m) => s + (m.omzet || 0), 0) / mingguan.length
    : 0;
  const mingguTerbaik = [...mingguan].sort((a, b) => (b.omzet || 0) - (a.omzet || 0))[0];
  const selisihTerbaik =
    mingguTerbaik && avgMingguan
      ? (((mingguTerbaik.omzet - avgMingguan) / avgMingguan) * 100).toFixed(0)
      : 0;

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

  const produk = data.produk || [];
  const maxProduk = Math.max(...produk.map((p) => p.nilai || 0), 1);
  const totalTopProduk = produk.reduce((s, p) => s + (p.nilai || 0), 0);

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
}
