import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_MAX_VISIBLE_PAGES = 4;
const MIN_VISIBLE_PAGES = 1;
const MAX_VISIBLE_PAGES_CAP = 7;

function computeMaxVisiblePages(containerWidth) {
  if (!containerWidth || containerWidth <= 0) return DEFAULT_MAX_VISIBLE_PAGES;
  // Reserve width for container padding (32px) + Sebelumnya/Berikutnya (~188px) + gaps (~20px)
  const availableForPages = Math.max(0, containerWidth - 240);
  const count = Math.floor(availableForPages / 38);
  return Math.max(MIN_VISIBLE_PAGES, Math.min(MAX_VISIBLE_PAGES_CAP, count));
}

export function PaginationBar({
  totalItems,
  itemsPerPage = 7,
  currentPage,
  onPageChange,
  itemLabel = "data",
  ariaLabel = "Navigasi halaman",
  className,
}) {
  const containerRef = useRef(null);
  const [maxVisiblePages, setMaxVisiblePages] = useState(
    DEFAULT_MAX_VISIBLE_PAGES,
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const update = () => {
      setMaxVisiblePages(computeMaxVisiblePages(el.clientWidth));
    };
    update();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect?.width ?? el.clientWidth;
        setMaxVisiblePages(computeMaxVisiblePages(width));
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [totalItems, itemsPerPage]);

  if (totalItems <= itemsPerPage) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const showingStart = startIndex + 1;
  const showingEnd = Math.min(startIndex + itemsPerPage, totalItems);

  const half = Math.floor(maxVisiblePages / 2);
  const windowStart = Math.max(
    1,
    Math.min(safePage - half, totalPages - maxVisiblePages + 1),
  );
  const windowEnd = Math.min(totalPages, windowStart + maxVisiblePages - 1);
  const visiblePages = Array.from(
    { length: windowEnd - windowStart + 1 },
    (_, idx) => windowStart + idx,
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        "flex min-w-0 max-w-full flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant bg-light-surface-container-low px-4 py-3",
        className,
      )}
    >
      <p className="text-xs text-light-on-surface-variant tabular-nums">
        Menampilkan {showingStart}–{showingEnd} dari {totalItems} {itemLabel}
      </p>
      <nav
        aria-label={ariaLabel}
        className="flex min-w-0 max-w-full flex-nowrap items-center gap-1"
      >
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label="Sebelumnya"
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface px-2 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        {visiblePages.map((pageNum) => {
          const isCurrent = pageNum === safePage;
          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-current={isCurrent ? "page" : undefined}
              aria-label={`Halaman ${pageNum}`}
              className={cn(
                "min-h-8 min-w-8 shrink-0 rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums transition-colors",
                isCurrent
                  ? "border-light-primary bg-light-primary text-light-on-primary"
                  : "border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container",
              )}
            >
              {pageNum}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          aria-label="Berikutnya"
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-light-outline-variant bg-light-surface px-2 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
        >
          <span>Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
