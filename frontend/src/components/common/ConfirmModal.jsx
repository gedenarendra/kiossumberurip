import { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Reusable accessible confirmation dialog before destructive or final actions.
 */
export function ConfirmModal({
  isOpen,
  title,
  message,
  details = [],
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-shell/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
          <h2 id="confirm-modal-title" className="font-headline text-base font-bold text-light-on-surface">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup konfirmasi"
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-light-outline hover:bg-light-surface-container hover:text-light-on-surface"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm text-light-on-surface-variant">{message}</p>

        {details.length > 0 && (
          <dl className="mt-4 space-y-1.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3.5 text-xs">
            {details.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-2">
                <dt className="text-light-on-surface-variant">{row.label}</dt>
                <dd className="font-semibold text-light-on-surface tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-10 rounded-lg bg-light-primary px-4 py-2 text-xs font-semibold text-light-on-primary hover:bg-light-primary-container"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
