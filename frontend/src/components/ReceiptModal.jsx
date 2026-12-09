import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { CUSTOMER_TYPES } from '@/data/appConfig';
import { formatRupiah } from '@/lib/utils';

export function ReceiptModal({ transaction, onClose }) {
  useEffect(() => {
    if (!transaction) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const customerLabel =
    CUSTOMER_TYPES.find((c) => c.id === transaction.customerType)?.label || 'Umum';

  const formattedDate = new Date(transaction.createdAt).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4"
    >
      <div className="w-full max-w-md rounded-lg border border-stone-300 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <h2 id="receipt-modal-title" className="text-base font-bold text-zinc-900">
            Nota Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup nota"
            className="flex min-h-9 min-w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-stone-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 font-mono text-xs text-zinc-800">
          <div className="border-b border-dashed border-stone-300 pb-3 text-center">
            <p className="font-sans text-sm font-bold text-zinc-900">KIOS SUMBER URIP</p>
            <p className="mt-0.5 font-sans text-xs text-zinc-600">{transaction.branchName}</p>
          </div>

          <div className="mt-3 space-y-1 border-b border-dashed border-stone-300 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">No. Nota</span>
              <span className="font-semibold">{transaction.invoiceNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Waktu</span>
              <span>{formattedDate}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Kasir</span>
              <span>{transaction.cashierName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Pelanggan</span>
              <span>
                {transaction.customerName} ({customerLabel})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Pembayaran</span>
              <span>{transaction.paymentMethod}</span>
            </div>
          </div>

          <div className="mt-3 space-y-2 border-b border-dashed border-stone-300 pb-3">
            {transaction.items.map((item) => (
              <div key={`${item.itemId}-${item.sku}`} className="flex justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-sans font-medium text-zinc-900">{item.name}</p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {item.qty} x {formatRupiah(item.unitPrice)}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatRupiah(item.subtotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="flex justify-between tabular-nums">
              <span className="text-zinc-600">Subtotal</span>
              <span>{formatRupiah(transaction.subtotal)}</span>
            </div>
            {transaction.discount > 0 && (
              <div className="flex justify-between text-emerald-700 tabular-nums">
                <span>Diskon {customerLabel}</span>
                <span>-{formatRupiah(transaction.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-stone-300 pt-2 font-sans text-sm font-bold text-zinc-900 tabular-nums">
              <span>Total Bayar</span>
              <span>{formatRupiah(transaction.total)}</span>
            </div>
            {transaction.paidAmount !== undefined && (
              <>
                <div className="flex justify-between text-zinc-700 tabular-nums">
                  <span>Dibayar ({transaction.paymentMethod})</span>
                  <span>{formatRupiah(transaction.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-zinc-900 tabular-nums">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaction.changeAmount ?? 0)}</span>
                </div>
              </>
            )}
            {transaction.status === 'Dibatalkan' && (
              <p className="mt-2 rounded-sm border border-red-200 bg-red-50 px-2 py-1 text-center font-sans text-xs font-semibold text-red-700">
                TRANSAKSI DIBATALKAN
              </p>
            )}
            {(transaction.totalCost !== undefined ||
              transaction.grossProfit !== undefined ||
              transaction.discountReason) && (
              <div className="no-print mt-3 space-y-1 rounded-md border border-stone-200 bg-stone-50 p-2.5 text-[11px] text-zinc-700">
                {transaction.discountReason && (
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Alasan Diskon</span>
                    <span className="font-medium text-right">{transaction.discountReason}</span>
                  </div>
                )}
                {transaction.totalCost !== undefined && (
                  <div className="flex justify-between gap-2 tabular-nums">
                    <span className="text-zinc-500">Total Modal (Admin)</span>
                    <span className="font-semibold">{formatRupiah(transaction.totalCost)}</span>
                  </div>
                )}
                {transaction.grossProfit !== undefined && (
                  <div className="flex justify-between gap-2 tabular-nums text-emerald-700">
                    <span>Laba Kotor (Admin)</span>
                    <span className="font-bold">{formatRupiah(transaction.grossProfit)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="no-print flex justify-end gap-2 border-t border-light-outline-variant px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:bg-light-primary-container"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Nota</span>
          </button>
        </div>
      </div>
    </div>
  );
}
