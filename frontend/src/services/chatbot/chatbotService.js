import { DEFAULT_DISCOUNT_RULE, DISCOUNT_CUSTOMER_TYPES } from "@/data/appConfig";
import { getStockRiskStatus } from "@/services/catalog/stockService";
import { formatRupiah } from "@/lib/utils";

export function createWelcomeMessage(role) {
  const isAdmin = role === "admin";
  return {
    id: "welcome",
    sender: "assistant",
    text: isAdmin
      ? "Halo. Tanyakan harga suku cadang, cek stok cabang, aturan diskon pelanggan, atau ringkasan omzet."
      : "Halo. Tanyakan harga suku cadang, cek stok cabang, atau aturan diskon pelanggan.",
  };
}

/**
 * Generate a grounded assistant reply using live catalog, stock, and transaction state.
 */
export function generateChatbotReply(
  rawQuery,
  {
    items,
    transactions,
    branches,
    activeBranch,
    discountRule = DEFAULT_DISCOUNT_RULE,
    userRole = "cashier",
  },
) {
  const query = String(rawQuery || "")
    .trim()
    .toLowerCase();
  if (!query) {
    return 'Silakan ketik pertanyaan, misalnya: "cek stok kritis", "harga oli", atau "aturan diskon rekanan".';
  }

  const branchId = activeBranch?.id || 1;
  const branchName = activeBranch?.name || "Cabang Aktif";

  if (
    query.includes("diskon") ||
    query.includes("rekanan") ||
    query.includes("mitra") ||
    query.includes("keluarga") ||
    query.includes("pemerintahan")
  ) {
    if (!discountRule?.isActive) {
      return "Program diskon pelanggan khusus saat ini sedang dinonaktifkan.";
    }
    const details = DISCOUNT_CUSTOMER_TYPES.map((t) => {
      const rate = discountRule?.ratesByType?.[t.id] || {};
      return `${t.label}: Suku Cadang ${rate.partsPercent ?? 0}%, Jasa ${rate.servicePercent ?? 0}%`;
    });
    return `Aturan diskon aktif:\n- ${details.join("\n- ")}\n(Pelanggan Umum tidak dikenai diskon).`;
  }

  if (
    query.includes("kritis") ||
    query.includes("habis") ||
    query.includes("menipis")
  ) {
    const lowItems = [];
    for (const item of items) {
      if (item.category === "Jasa") continue;
      const stock = Number(item.stockByBranch[branchId] ?? 0);
      const risk = getStockRiskStatus(stock, item.minStock, item.category);
      if (risk === "kritis" || risk === "waspada") {
        lowItems.push(`${item.name} (${stock} ${item.unit}, status ${risk})`);
      }
    }
    if (lowItems.length === 0) {
      return `Semua suku cadang di ${branchName} berada pada stok aman.`;
    }
    return `Stok perlu perhatian di ${branchName}: ${lowItems.join("; ")}.`;
  }

  if (
    query.includes("omzet") ||
    query.includes("transaksi") ||
    query.includes("penjualan")
  ) {
    if (userRole !== "admin") {
      return "Maaf, ringkasan omzet dan data penjualan hanya dapat diakses oleh Admin/Pemilik.";
    }
    const validTransactions = transactions.filter(
      (t) => t.status !== "Dibatalkan",
    );
    const branchTrx = validTransactions.filter((t) => t.branchId === branchId);
    const branchTotal = branchTrx.reduce((sum, t) => sum + t.total, 0);
    const allTotal = validTransactions.reduce((sum, t) => sum + t.total, 0);
    return `Di ${branchName} tercatat ${branchTrx.length} nota dengan total ${formatRupiah(
      branchTotal,
    )}. Total seluruh ${branches.length} cabang saat ini ${formatRupiah(allTotal)} (${
      validTransactions.length
    } nota).`;
  }

  const matchedItems = items.filter((item) => {
    const tokens = query.split(/\s+/).filter((t) => t.length >= 3);
    return tokens.some(
      (token) =>
        item.name.toLowerCase().includes(token) ||
        item.sku.toLowerCase().includes(token),
    );
  });

  if (matchedItems.length > 0) {
    const lines = matchedItems.slice(0, 4).map((item) => {
      const stockInfo =
        item.category === "Jasa"
          ? "Layanan"
          : `Stok ${branchName}: ${Number(item.stockByBranch[branchId] ?? 0)} ${item.unit}`;
      return `- ${item.name} (${item.sku}): ${formatRupiah(item.price)} | ${stockInfo}`;
    });
    return `Hasil pencarian katalog:\n${lines.join("\n")}`;
  }

  if (userRole === "admin") {
    return `Saya dapat membantu mengecek data simulasi di ${branchName}: harga & stok barang (contoh: "harga oli", "busi"), "cek stok kritis", "aturan diskon rekanan", atau "ringkasan omzet".`;
  }
  return `Saya dapat membantu mengecek data simulasi di ${branchName}: harga & stok barang (contoh: "harga oli", "busi"), "cek stok kritis", atau "aturan diskon rekanan".`;
}
