import { useState } from "react";
import { Receipt } from "lucide-react";
import { useAuth } from "@/context/auth/AuthContext";
import { useStore } from "@/context/store/StoreContext";
import { useToast } from "@/context/toast/ToastContext";
import { Layout } from "@/components/layout/Layout";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { EmptyState } from "@/components/common/EmptyState";
import { ReceiptModal } from "@/components/ReceiptModal";
import { PaginationBar } from "@/components/common/PaginationBar";
import { usePagination } from "@/hooks/ui/usePagination";
import { filterTransactions } from "@/hooks/transaction/transactionService";
import { isMockApiEnabled } from "@/hooks/auth/sessionHelpers";
import {
  fetchTransactionDetailApi,
  fetchTransactionReceiptApi,
} from "@/hooks/api/backendServices";
import { CUSTOMER_TYPES } from "@/data/appConfig";
import { cn, formatRupiah } from "@/lib/utils";

const ITEMS_PER_PAGE = 7;

export function TransactionsPage() {
  const { activeBranch, branches, user } = useAuth();
  const { transactions, cancelTransaction } = useStore();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [branchScope, setBranchScope] = useState("active");
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const isAdmin = user?.role === "admin";
  const filteredTransactions = filterTransactions(transactions, {
    branchScope,
    activeBranchId: activeBranch?.id,
    search,
  });
  const {
    currentPage,
    setPage,
    resetPage,
    paginatedItems: paginatedTransactions,
  } = usePagination(filteredTransactions, ITEMS_PER_PAGE);

  const handleOpenReceipt = async (trx) => {
    const needsItems = !Array.isArray(trx.items) || trx.items.length === 0;
    const needsAdminProfit = isAdmin && trx.grossProfit === undefined;
    if (!isMockApiEnabled() && (needsItems || needsAdminProfit)) {
      try {
        const detailed = isAdmin
          ? await fetchTransactionDetailApi(trx.id, branches)
          : await fetchTransactionReceiptApi(trx.id, branches);
        setSelectedReceipt(detailed);
        return;
      } catch (err) {
        toast.error(err?.message || "Gagal memuat detail nota.");
      }
    }
    setSelectedReceipt(trx);
  };

  const handleCancel = (trx) => {
    try {
      cancelTransaction(trx.id);
      toast.info(
        `Transaksi ${trx.invoiceNumber} dibatalkan dan stok dikembalikan.`,
      );
    } catch (err) {
      toast.error(err?.message || "Gagal membatalkan transaksi.");
    }
  };

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Riwayat Nota"
          description="Daftar transaksi tersimpan beserta pratinjau cetak ulang nota."
          actions={
            isAdmin ? (
              <div className="inline-flex gap-1 rounded-xl border border-light-outline-variant bg-light-surface-container p-1">
                <button
                  type="button"
                  onClick={() => {
                    setBranchScope("active");
                    resetPage();
                  }}
                  className={cn(
                    "min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    branchScope === "active"
                      ? "bg-shell text-on-shell"
                      : "text-light-on-surface-variant hover:text-light-on-surface",
                  )}
                >
                  Cabang Aktif
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBranchScope("all");
                    resetPage();
                  }}
                  className={cn(
                    "min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    branchScope === "all"
                      ? "bg-shell text-on-shell"
                      : "text-light-on-surface-variant hover:text-light-on-surface",
                  )}
                >
                  Semua Cabang
                </button>
              </div>
            ) : null
          }
        />

        <SearchInput
          sticky
          className="max-w-md"
          ariaLabel="Cari nomor nota atau pelanggan"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            resetPage();
          }}
          placeholder="Cari nomor nota atau nama pelanggan..."
        />

        {filteredTransactions.length === 0 ? (
          <EmptyState
            className="p-10"
            icon={Receipt}
            title="Belum ada transaksi yang sesuai filter ini."
            description="Catat transaksi baru di menu Kasir (POS) atau ubah filter cabang/pencarian."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm">
            <table className="w-full min-w-160 text-left text-sm">
              <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th className="px-4 py-3">No. Nota</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedTransactions.map((trx) => {
                  const isCancelled = trx.status === "Dibatalkan";
                  return (
                    <tr
                      key={trx.id}
                      className="hover:bg-light-surface-container-low"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-light-on-surface">
                        {trx.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-xs text-light-on-surface-variant">
                        {trx.branchName}
                      </td>
                      <td className="px-4 py-3 text-xs text-light-on-surface">
                        <span className="font-semibold">
                          {trx.customerName}
                        </span>
                        <span className="ml-1.5 rounded-full bg-light-surface-container px-2 py-0.5 text-[11px] font-medium text-light-on-surface-variant">
                          {CUSTOMER_TYPES.find((c) => c.id === trx.customerType)
                            ?.label || "Umum"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-light-on-surface-variant">
                        {trx.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            isCancelled
                              ? "bg-light-error-container text-light-on-error-container"
                              : "bg-success-container text-on-success-container",
                          )}
                        >
                          {trx.status || "Selesai"}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-semibold tabular-nums",
                          isCancelled
                            ? "text-light-on-surface-variant line-through"
                            : "text-light-on-surface",
                        )}
                      >
                        {formatRupiah(trx.total)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(trx)}
                            className="min-h-9 rounded-lg bg-light-surface-container px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high"
                          >
                            Lihat Nota
                          </button>
                          {isAdmin && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleCancel(trx)}
                              aria-label={`Batalkan ${trx.invoiceNumber}`}
                              className="min-h-9 rounded-lg bg-light-error-container px-3 py-1.5 text-xs font-semibold text-light-on-error-container hover:bg-red-100"
                            >
                              Batalkan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <PaginationBar
              totalItems={filteredTransactions.length}
              itemsPerPage={ITEMS_PER_PAGE}
              currentPage={currentPage}
              onPageChange={setPage}
              itemLabel="transaksi"
              ariaLabel="Navigasi halaman riwayat nota"
            />
          </div>
        )}
      </div>

      <ReceiptModal
        transaction={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </Layout>
  );
}
