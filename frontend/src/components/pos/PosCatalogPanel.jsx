import { Plus } from 'lucide-react';
import { SearchInput } from '@/components/common/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { PaginationBar } from '@/components/common/PaginationBar';
import { getStockRiskStatus } from '@/hooks/catalog/stockHooks';
import { cn, formatRupiah, getStockRiskBadgeClass } from '@/lib/utils';

export function PosCatalogPanel({
  search,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  categoryTabs,
  onResetFilters,
  filteredItems,
  paginatedItems,
  currentPage,
  onPageChange,
  itemsPerPage,
  branchId,
  activeCustomerLabel,
  activeRates,
  onAddToCart,
}) {
  return (
    <section aria-label="Katalog barang dan jasa" className="space-y-4 lg:col-span-7 xl:col-span-8">
      <div className="sticky top-17 z-20 flex flex-col gap-3 bg-light-background/95 py-2 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between lg:top-16">
        <SearchInput
          className="flex-1"
          ariaLabel="Cari suku cadang atau SKU"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari nama barang, jasa, atau SKU..."
        />

        <div
          role="tablist"
          aria-label="Filter kategori"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-light-outline-variant bg-light-surface-container p-1"
        >
          {categoryTabs.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat}
              onClick={() => onCategoryChange(cat)}
              className={cn(
                'min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                categoryFilter === cat
                  ? 'bg-light-surface text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          className="p-10"
          title="Tidak ada item yang cocok dengan pencarian."
          description="Coba kata kunci lain atau tampilkan semua kategori."
          action={
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-10 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
            >
              Tampilkan Semua Item
            </button>
          }
        />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {paginatedItems.map((item) => {
              const stock = Number(item.stockByBranch[branchId] ?? 0);
              const isService = item.category === 'Jasa';
              const risk = getStockRiskStatus(stock, item.minStock, item.category);
              const outOfStock = !isService && stock <= 0;
              const itemDiscountRate =
                item.category === 'Suku Cadang'
                  ? activeRates.partsPercent
                  : item.category === 'Jasa'
                    ? activeRates.servicePercent
                    : 0;

              return (
                <li
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs text-light-outline">{item.sku}</span>
                      <p className="mt-0.5 text-sm font-bold text-light-on-surface">{item.name}</p>
                      <p className="text-xs text-light-on-surface-variant">{item.category}</p>
                    </div>
                    {!isService ? (
                      <span
                        className={cn(
                          'shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize tabular-nums',
                          getStockRiskBadgeClass(risk)
                        )}
                      >
                        Stok: {stock} {item.unit}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-light-secondary-container px-2.5 py-0.5 text-[11px] font-semibold text-light-on-secondary-container">
                        Jasa
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-light-outline-variant pt-3">
                    <div>
                      <p className="font-headline text-base font-bold text-light-on-surface tabular-nums">
                        {formatRupiah(item.price)}
                      </p>
                      {itemDiscountRate > 0 && (
                        <p className="text-[11px] font-semibold text-success tabular-nums">
                          {activeCustomerLabel}:{' '}
                          {formatRupiah(item.price * (1 - itemDiscountRate / 100))}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onAddToCart(item)}
                      className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-light-primary px-3.5 py-1.5 text-xs font-semibold text-light-on-primary transition-colors hover:bg-light-primary-container disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{outOfStock ? 'Habis' : 'Tambah'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <PaginationBar
            totalItems={filteredItems.length}
            itemsPerPage={itemsPerPage}
            currentPage={currentPage}
            onPageChange={onPageChange}
            itemLabel="item katalog"
            ariaLabel="Navigasi halaman katalog POS"
            className="rounded-2xl border shadow-sm"
          />
        </>
      )}
    </section>
  );
}
