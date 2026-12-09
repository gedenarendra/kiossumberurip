import { RotateCcw, X } from 'lucide-react';
import { useModalFocus } from '@/hooks/ui/useModalFocus';

export function GuideModal({ isOpen, onClose, isMockApi, onResetDemo }) {
  const dialogRef = useModalFocus(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-shell/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
          <h2 id="guide-title" className="font-headline text-lg font-bold text-light-on-surface">
            Panduan Penggunaan Singkat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-light-outline hover:bg-light-surface-container hover:text-light-on-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm text-light-on-surface-variant">
          <li>
            <strong>Pilih Cabang Aktif</strong> di bar atas (Padang Kerta, Jalan Nenas, atau Paye)
            sebelum mencatat transaksi agar stok terpotong di cabang yang tepat.
          </li>
          <li>
            <strong>Catat Transaksi POS:</strong> Pilih suku cadang atau jasa servis, tentukan tipe
            pelanggan (<em>Umum</em>, <em>Mitra Rekanan</em>, <em>Keluarga</em>, atau{' '}
            <em>Pemerintahan</em>), isi uang bayar, lalu simpan dan cetak nota.
          </li>
          <li>
            <strong>Riwayat Nota:</strong> Cek ulang, cetak ulang, atau batalkan transaksi (Admin) di
            menu Riwayat Nota.
          </li>
          <li>
            <strong>Tanya Asisten:</strong> Gunakan tombol <em>Tanya Asisten</em> di pojok kanan
            bawah untuk mengecek harga, stok cabang, atau aturan diskon pelanggan.
          </li>
          <li>
            <strong>Admin / Pemilik:</strong> Pantau ringkasan omzet cabang, sesuaikan stok di
            Inventaris 3 Cabang, kelola Master Data, dan buat Draf Restock.
          </li>
        </ol>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-light-outline-variant pt-4">
          {isMockApi ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Data Simulasi</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
