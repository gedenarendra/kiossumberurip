import { useEffect, useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { PaginationBar } from '@/components/common/PaginationBar';
import { usePagination } from '@/hooks/ui/usePagination';
import { useAuth } from '@/context/auth/AuthContext';
import { useStore } from '@/context/store/StoreContext';
import { useToast } from '@/context/toast/ToastContext';
import { filterInventorySpareparts, getStockRiskStatus } from '@/hooks/catalog/stockHooks';
import { RISK_FILTERS } from '@/data/appConfig';
import { cn, getStockRiskBadgeClass } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function AdminInventoryPage() {
  const { branches, activeBranch } = useAuth();
  const { items, stepItemStock } = useStore();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('Semua');
  const [adjustingKey, setAdjustingKey] = useState(null);

  const visibleBranches = activeBranch ? [activeBranch] : branches.slice(0, 1);

  const spareparts = filterInventorySpareparts(items, visibleBranches, { search, riskFilter });
  const {
    currentPage,
    setPage,
    resetPage,
    paginatedItems: paginatedSpareparts,
  } = usePagination(spareparts, ITEMS_PER_PAGE);

  useEffect(() => {
    resetPage();
  }, [activeBranch?.id]);

  const riskCounts = { kritis: 0, waspada: 0, aman: 0 };
  for (const item of items) {
    if (item.category === 'Jasa') continue;
    for (const branch of visibleBranches) {
      const risk = getStockRiskStatus(item.stockByBranch[branch.id] ?? 0, item.minStock, item.category);
      riskCounts[risk] += 1;
    }
  }

  const handleStepStock = async (item, branchId, delta) => {
    const key = `${item.id}:${branchId}`;
    setAdjustingKey(key);
    try {
      const nextQty = await stepItemStock(item.id, branchId, delta);
      toast.success(`Stok ${item.name} diperbarui menjadi ${nextQty} ${item.unit}.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal memperbarui stok.');
    } finally {
      setAdjustingKey(null);
    }
  };

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title={activeBranch ? `Inventaris ${activeBranch.address || activeBranch.name}` : 'Inventaris Cabang'}
          description="Pantau dan sesuaikan stok fisik suku cadang pada cabang yang sedang aktif di navbar."
        />

        {/* Risk Summary Pills */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm">
            <div>
              <p className="text-xs text-light-on-surface-variant">Stok Kritis</p>
              <p className="font-headline text-xl font-bold tabular-nums text-light-error">
                {riskCounts.kritis} Slot
              </p>
            </div>
            <span className="rounded-full bg-light-error-container px-2.5 py-1 text-[11px] font-semibold text-light-on-error-container">
              Kritis
            </span>
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm">
            <div>
              <p className="text-xs text-light-on-surface-variant">Stok Waspada</p>
              <p className="font-headline text-xl font-bold tabular-nums text-warning">
                {riskCounts.waspada} Slot
              </p>
            </div>
            <span className="rounded-full bg-warning-container px-2.5 py-1 text-[11px] font-semibold text-on-warning-container">
              Waspada
            </span>
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm">
            <div>
              <p className="text-xs text-light-on-surface-variant">Stok Aman</p>
              <p className="font-headline text-xl font-bold tabular-nums text-success">
                {riskCounts.aman} Slot
              </p>
            </div>
            <span className="rounded-full bg-success-container px-2.5 py-1 text-[11px] font-semibold text-on-success-container">
              Aman
            </span>
          </div>
        </section>

        <div className="sticky top-17 z-20 flex flex-col gap-3 bg-light-background/95 py-2 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between lg:top-16">
          <SearchInput
            className="max-w-sm flex-1"
            ariaLabel="Cari suku cadang"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            placeholder="Cari SKU atau nama suku cadang..."
          />

          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-light-outline-variant bg-light-surface-container p-1">
            {RISK_FILTERS.map((risk) => (
              <button
                key={risk}
                type="button"
                onClick={() => {
                  setRiskFilter(risk);
                  resetPage();
                }}
                className={cn(
                  'min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors',
                  riskFilter === risk
                    ? 'bg-shell text-on-shell'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                )}
              >
                {risk}
              </button>
            ))}
          </div>
        </div>

        {spareparts.length === 0 ? (
          <EmptyState
            className="p-10"
            title="Tidak ada suku cadang yang sesuai filter."
            description='Ubah kata kunci pencarian atau pilih status "Semua".'
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm">
            <table className="w-full min-w-190 text-left text-sm">
              <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th className="px-4 py-3">SKU &amp; Nama Barang</th>
                  <th className="px-4 py-3 text-center">Min. Stok</th>
                  {visibleBranches.map((b) => (
                    <th key={b.id} className="px-4 py-3 text-center">
                      {b.address}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedSpareparts.map((item) => (
                  <tr key={item.id} className="hover:bg-light-surface-container-low">
                    <td className="px-4 py-3">
                      <p className="font-mono text-[11px] text-light-outline">{item.sku}</p>
                      <p className="text-sm font-semibold text-light-on-surface">{item.name}</p>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-medium tabular-nums text-light-on-surface-variant">
                      {item.minStock} {item.unit}
                    </td>
                    {visibleBranches.map((branch) => {
                      const stock = Number(item.stockByBranch[branch.id] ?? 0);
                      const risk = getStockRiskStatus(stock, item.minStock, item.category);
                      const isAdjusting = adjustingKey === `${item.id}:${branch.id}`;
                      return (
                        <td key={branch.id} className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStepStock(item, branch.id, -1)}
                              disabled={isAdjusting || stock <= 0}
                              aria-label={`Kurangi stok ${item.name} di ${branch.address}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span
                              className={cn(
                                'min-w-13.5 rounded-full border px-2.5 py-1 text-center text-xs font-semibold tabular-nums',
                                getStockRiskBadgeClass(risk)
                              )}
                            >
                              {stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStepStock(item, branch.id, 1)}
                              disabled={isAdjusting}
                              aria-label={`Tambah stok ${item.name} di ${branch.address}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            <PaginationBar
              totalItems={spareparts.length}
              itemsPerPage={ITEMS_PER_PAGE}
              currentPage={currentPage}
              onPageChange={setPage}
              itemLabel="suku cadang"
              ariaLabel="Navigasi halaman inventaris"
            />
          </div>
        )}
      </div>
    </Layout>
  );
}
