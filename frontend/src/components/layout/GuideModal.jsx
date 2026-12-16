import { X } from 'lucide-react';
import { GUIDE_ITEMS_BY_ROLE } from '@/data/appConfig';
import { useModalFocus } from '@/hooks/ui/useModalFocus';

export function GuideModal({ isOpen, onClose, isAdmin = false }) {
  const dialogRef = useModalFocus(isOpen, onClose);

  if (!isOpen) return null;

  const guideItems = isAdmin ? GUIDE_ITEMS_BY_ROLE.admin : GUIDE_ITEMS_BY_ROLE.cashier;
  const roleLabel = isAdmin ? 'Peran: Admin / Pemilik' : 'Peran: Kasir';

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-shell/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
          <div>
            <h2 id="guide-title" className="font-headline text-lg font-bold text-light-on-surface">
              Panduan Penggunaan Singkat
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-light-primary">{roleLabel}</p>
          </div>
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
          {guideItems.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong> {item.description}
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-light-outline-variant pt-4">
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
