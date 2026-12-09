import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { PaginationBar } from '@/components/common/PaginationBar';
import { useStore } from '@/context/store/StoreContext';
import { useToast } from '@/context/toast/ToastContext';
import { usePagination } from '@/hooks/ui/usePagination';
import { cn, formatRupiah } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function MasterCatalogTab() {
  const { items, categories, addCatalogItem, updateCatalogItem } = useStore();
  const toast = useToast();

  const [editingId, setEditingId] = useState(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Suku Cadang');
  const [unit, setUnit] = useState('Pcs');
  const [price, setPrice] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [initialStock, setInitialStock] = useState('10');

  const {
    currentPage: currentCatalogPage,
    setPage: setCatalogPage,
    paginatedItems,
  } = usePagination(items, ITEMS_PER_PAGE);

  const activeCategories = categories.filter((c) => c.isActive);

  const resetForm = () => {
    setEditingId(null);
    setSku('');
    setName('');
    setCategory(activeCategories[0]?.name || 'Suku Cadang');
    setUnit('Pcs');
    setPrice('');
    setMinStock('5');
    setInitialStock('10');
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setUnit(item.unit);
    setPrice(String(item.price));
    setMinStock(String(item.minStock ?? 0));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        updateCatalogItem(editingId, {
          sku,
          name,
          category,
          unit,
          price,
          minStock,
        });
        toast.success(`Perubahan pada ${name.trim()} disimpan.`);
        resetForm();
        return;
      }

      const created = addCatalogItem({
        sku,
        name,
        category,
        unit,
        price,
        minStock,
        initialStock,
      });
      toast.success(`${created.name} (${created.sku}) ditambahkan ke katalog.`);
      resetForm();
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan item.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-3.5 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm lg:col-span-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-base font-bold text-light-on-surface">
            {editingId ? 'Edit Item Katalog' : 'Tambah Item Baru'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-light-primary underline hover:text-light-primary-container"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div>
          <label htmlFor="master-sku" className="block text-xs font-semibold text-light-on-surface">
            Kode SKU
          </label>
          <input
            id="master-sku"
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="Contoh: OLI-YAM-10"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm uppercase focus:border-light-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="master-name"
            className="block text-xs font-semibold text-light-on-surface"
          >
            Nama Barang / Jasa
          </label>
          <input
            id="master-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Oli Yamalube Matic 0.8L"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="master-category"
              className="block text-xs font-semibold text-light-on-surface"
            >
              Kategori
            </label>
            <select
              id="master-category"
              value={category}
              onChange={(e) => {
                const nextCat = e.target.value;
                setCategory(nextCat);
                setUnit(nextCat === 'Jasa' ? 'Layanan' : 'Pcs');
              }}
              className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
            >
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="master-unit"
              className="block text-xs font-semibold text-light-on-surface"
            >
              Satuan
            </label>
            <input
              id="master-unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="master-price"
            className="block text-xs font-semibold text-light-on-surface"
          >
            Harga Jual (Rp)
          </label>
          <input
            id="master-price"
            type="number"
            min="0"
            step="100"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Contoh: 55000"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
          />
        </div>

        {category !== 'Jasa' && (
          <div className={cn('grid gap-3', editingId ? 'grid-cols-1' : 'grid-cols-2')}>
            <div>
              <label
                htmlFor="master-min-stock"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Min. Stok Aman
              </label>
              <input
                id="master-min-stock"
                type="number"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
              />
            </div>
            {!editingId && (
              <div>
                <label
                  htmlFor="master-init-stock"
                  className="block text-xs font-semibold text-light-on-surface"
                >
                  Stok Awal / Cabang
                </label>
                <input
                  id="master-init-stock"
                  type="number"
                  min="0"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container"
        >
          {editingId ? (
            <span>Simpan Perubahan</span>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Simpan ke Katalog</span>
            </>
          )}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm lg:col-span-8">
        <table className="w-full min-w-145 text-left text-sm">
          <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
            <tr>
              <th className="px-4 py-3">SKU &amp; Nama</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3 text-right">Harga</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {paginatedItems.map((item) => (
              <tr
                key={item.id}
                className={cn(
                  'hover:bg-light-surface-container-low',
                  editingId === item.id && 'bg-blue-50/40'
                )}
              >
                <td className="px-4 py-3">
                  <p className="font-mono text-[11px] text-light-outline">{item.sku}</p>
                  <p className="font-semibold text-light-on-surface">{item.name}</p>
                </td>
                <td className="px-4 py-3 text-xs text-light-on-surface-variant">
                  {item.category} ({item.unit})
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-light-on-surface">
                  <p>{formatRupiah(item.price)}</p>
                  {item.costPrice !== undefined && (
                    <p className="text-[11px] font-normal text-light-on-surface-variant">
                      Modal: {formatRupiah(item.costPrice)}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-light-surface-container px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateCatalogItem(item.id, { isActive: !item.isActive });
                        toast.info(`${item.name} ${!item.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
                      }}
                      className={cn(
                        'min-h-8 rounded-full px-2.5 py-1 text-xs font-semibold',
                        item.isActive
                          ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                          : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                      )}
                    >
                      {item.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <PaginationBar
          totalItems={items.length}
          itemsPerPage={ITEMS_PER_PAGE}
          currentPage={currentCatalogPage}
          onPageChange={setCatalogPage}
          itemLabel="item katalog"
          ariaLabel="Navigasi halaman katalog"
        />
      </div>
    </div>
  );
}
