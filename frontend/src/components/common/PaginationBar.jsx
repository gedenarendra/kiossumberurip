import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PaginationBar({
  totalItems,
  itemsPerPage = 7,
  currentPage,
  onPageChange,
  itemLabel = 'data',
  ariaLabel = 'Navigasi halaman',
  className,
}) {
  if (totalItems <= itemsPerPage) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const showingStart = startIndex + 1;
  const showingEnd = Math.min(startIndex + itemsPerPage, totalItems);

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-light-outline-variant bg-light-surface-container-low px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <p className="text-xs text-light-on-surface-variant tabular-nums">
        Menampilkan {showingStart}–{showingEnd} dari {totalItems} {itemLabel}
      </p>
      <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
          <button
            key={pageNum}
            type="button"
            onClick={() => onPageChange(pageNum)}
            aria-current={pageNum === safePage ? 'page' : undefined}
            aria-label={`Halaman ${pageNum}`}
            className={cn(
              'min-h-9 min-w-9 rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors',
              pageNum === safePage
                ? 'border-light-primary bg-light-primary text-light-on-primary'
                : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container'
            )}
          >
            {pageNum}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
        >
          <span>Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
