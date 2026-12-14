import { useCallback, useRef } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useModalFocus } from '@/hooks/ui/useModalFocus';
import { useSalesImport } from '@/hooks/transactions/useSalesImport';
import { cn, formatRupiah } from '@/lib/utils';

export function ImportSalesModal({ isOpen, onClose, branchScopeId = 'all' }) {
  const fileInputRef = useRef(null);

  const clearAndClose = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  }, [onClose]);

  const {
    selectedFile,
    deductStock,
    isDownloading,
    isPreviewing,
    isConfirming,
    preview,
    activeTab,
    setActiveTab,
    selectFile,
    toggleDeductStock,
    downloadTemplate,
    confirmImport,
    resetImport,
  } = useSalesImport({ branchScopeId, onSuccess: clearAndClose });

  const handleClose = useCallback(() => {
    if (isPreviewing || isConfirming) return;
    resetImport();
    clearAndClose();
  }, [clearAndClose, isConfirming, isPreviewing, resetImport]);

  const dialogRef = useModalFocus(isOpen, handleClose);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await selectFile(file);
  };

  const handleDeductStockToggle = async (checked) => {
    await toggleDeductStock(checked);
  };

  const handleDownloadTemplate = () => downloadTemplate();

  const handleConfirm = () => confirmImport();

  const summary = preview?.summary;
  const validRows = preview?.validRows || [];
  const invalidRows = preview?.invalidRows || [];

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-busy={isPreviewing || isConfirming}
      aria-labelledby="import-sales-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-light-outline-variant px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-shell text-accent">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="import-sales-modal-title"
                className="font-headline text-lg font-bold text-light-on-surface"
              >
                Import Penjualan dari Excel (.xlsx)
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                Unggah file Excel untuk disaring otomatis sebelum masuk ke database & dasbor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isPreviewing || isConfirming}
            className="rounded-lg p-2 text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface disabled:opacity-50"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Step 1: Template & Opsi */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container/60 p-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-light-on-surface">
                1. Gunakan Template Resmi (.xlsx)
              </p>
              <p className="text-xs text-light-on-surface-variant">
                Template sudah dilengkapi dropdown kode cabang/produk dan sheet referensi, serta
                tetap bisa diisi manual.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={isDownloading}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-light-outline-variant bg-light-surface px-4 py-2 text-xs font-semibold text-light-on-surface shadow-xs transition-colors hover:bg-light-surface-container disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {isDownloading ? 'Mengunduh...' : 'Unduh Template .xlsx'}
            </button>
          </div>

          {/* Step 2: Upload & Opsi Stok */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-light-on-surface">
                2. Unggah & Saring Data Penjualan
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-light-on-surface">
                <input
                  type="checkbox"
                  checked={deductStock}
                  onChange={(e) => handleDeductStockToggle(e.target.checked)}
                  disabled={isPreviewing || isConfirming}
                  className="h-4 w-4 rounded border-light-outline-variant accent-shell"
                />
                Potong stok inventori otomatis (hapus centang jika data historis/arsip)
              </label>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-light-outline-variant bg-light-surface-container/30 px-4 py-6 text-center transition-colors hover:border-light-primary hover:bg-light-surface-container/60">
              <Upload className="h-7 w-7 text-light-on-surface-variant" aria-hidden="true" />
              <div className="text-xs">
                <span className="font-semibold text-light-on-surface">
                  {selectedFile ? selectedFile.name : 'Klik untuk memilih file .xlsx'}
                </span>
                <p className="mt-0.5 text-light-on-surface-variant">Maksimal 5 MB · Format .xlsx</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                disabled={isPreviewing || isConfirming}
                className="hidden"
              />
            </label>
          </div>

          {isPreviewing && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface-container/40 p-4 text-center text-xs font-medium text-light-on-surface-variant">
              Membaca dan menyaring baris Excel terhadap data cabang, produk, dan stok...
            </div>
          )}

          {/* Step 3: Preview Hasil Saringan */}
          {summary && !isPreviewing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-light-outline-variant bg-light-surface p-3">
                  <p className="text-[11px] text-light-on-surface-variant">Total Baris</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-light-on-surface">
                    {summary.totalRows}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] text-emerald-800">Lolos Saringan (Valid)</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-900">
                    {summary.validRowsCount}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-[11px] text-rose-800">Ditolak (Disaring)</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-rose-900">
                    {summary.invalidRowsCount}
                  </p>
                </div>
                <div className="rounded-xl border border-light-outline-variant bg-light-surface p-3">
                  <p className="text-[11px] text-light-on-surface-variant">
                    Estimasi Omzet ({summary.estimatedTransactions} trx)
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-light-on-surface">
                    {formatRupiah(summary.totalNetAmount)}
                  </p>
                </div>
              </div>

              {/* Tabs Valid / Ditolak */}
              <div className="flex gap-2 border-b border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setActiveTab('valid')}
                  className={cn(
                    'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors',
                    activeTab === 'valid'
                      ? 'border-shell text-light-on-surface'
                      : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                  )}
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Baris Valid ({validRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('invalid')}
                  className={cn(
                    'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors',
                    activeTab === 'invalid'
                      ? 'border-shell text-light-on-surface'
                      : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                  )}
                >
                  <AlertCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  Baris Ditolak ({invalidRows.length})
                </button>
              </div>

              {activeTab === 'valid' ? (
                validRows.length === 0 ? (
                  <p className="py-4 text-center text-xs text-light-on-surface-variant">
                    Tidak ada baris yang lolos validasi.
                  </p>
                ) : (
                  <div className="max-h-60 overflow-auto rounded-xl border border-light-outline-variant">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-light-surface-container text-[11px] uppercase text-light-on-surface-variant">
                        <tr>
                          <th className="px-3 py-2">Baris</th>
                          <th className="px-3 py-2">Tanggal</th>
                          <th className="px-3 py-2">Cabang</th>
                          <th className="px-3 py-2">Produk</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {validRows.slice(0, 100).map((r) => (
                          <tr key={r.rowNumber}>
                            <td className="px-3 py-2 tabular-nums text-light-on-surface-variant">
                              #{r.rowNumber}
                            </td>
                            <td className="px-3 py-2 tabular-nums">{r.transactionDate}</td>
                            <td className="px-3 py-2">{r.branchId}</td>
                            <td className="px-3 py-2">
                              <span className="font-medium">{r.productId}</span> · {r.productName}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{r.qty}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                              {formatRupiah(r.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {validRows.length > 100 && (
                      <p className="border-t border-light-outline-variant bg-light-surface-container/40 px-3 py-1.5 text-[11px] text-light-on-surface-variant">
                        Menampilkan 100 dari {validRows.length} baris valid. Semua{' '}
                        {validRows.length} baris akan disimpan.
                      </p>
                    )}
                  </div>
                )
              ) : invalidRows.length === 0 ? (
                <p className="py-4 text-center text-xs text-emerald-700">
                  Semua baris lolos validasi tanpa error.
                </p>
              ) : (
                <div className="max-h-60 overflow-auto rounded-xl border border-rose-200">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-rose-50 text-[11px] uppercase text-rose-800">
                      <tr>
                        <th className="px-3 py-2">Baris</th>
                        <th className="px-3 py-2">Data</th>
                        <th className="px-3 py-2">Alasan Ditolak</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100">
                      {invalidRows.map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-3 py-2 font-semibold tabular-nums text-rose-900">
                            #{r.rowNumber}
                          </td>
                          <td className="px-3 py-2 text-light-on-surface-variant">
                            {[
                              r.raw?.tanggal_transaksi,
                              r.raw?.kode_cabang,
                              r.raw?.kode_produk,
                              r.raw?.qty ? `qty:${r.raw.qty}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || '-'}
                          </td>
                          <td className="px-3 py-2 text-rose-800">{r.errors.join('; ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-light-outline-variant px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={isPreviewing || isConfirming}
            className="min-h-10 rounded-xl border border-light-outline-variant px-4 py-2 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!validRows.length || isPreviewing || isConfirming}
            className="min-h-10 rounded-xl bg-shell px-4 py-2 text-xs font-semibold text-on-shell transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isConfirming
              ? 'Menyimpan ke Database...'
              : `Simpan ${validRows.length} Baris Valid ke Database`}
          </button>
        </div>
      </div>
    </div>
  );
}
