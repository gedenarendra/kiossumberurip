import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { PaginationBar } from '@/components/common/PaginationBar';
import { useStore } from '@/context/store/useStore';
import { useToast } from '@/context/toast/useToast';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { usePagination } from '@/hooks/ui/usePagination';
import { getDefaultUnitForCategory, isServiceCategory } from '@/services/catalog/itemService';
import { cn, formatRupiah } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function MasterCatalogTab() {
  const { items, categories, addCatalogItem, updateCatalogItem } = useStore();
  const toast = useToast();
  const isMobile = useIsMobile();

  const activeCategories = categories.filter((c) => c.isActive);

  const [form, setForm] = useState({
    editingId: null,
    sku: '',
    name: '',
    category: 'Suku Cadang',
    unit: 'Pcs',
    price: '',
    minStock: '5',
    initialStock: '10',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const {
    currentPage: currentCatalogPage,
    setPage: setCatalogPage,
    paginatedItems,
  } = usePagination(items, ITEMS_PER_PAGE);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setForm({
      editingId: null,
      sku: '',
      name: '',
      category: activeCategories[0]?.name || 'Suku Cadang',
      unit: 'Pcs',
      price: '',
      minStock: '5',
      initialStock: '10',
    });
  };

  const startEdit = (item) => {
    setForm((prev) => ({
      ...prev,
      editingId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.categoryName || item.category,
      unit: item.unit,
      price: String(item.price),
      minStock: String(item.minStock ?? 0),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (form.editingId) {
        await updateCatalogItem(form.editingId, {
          sku: form.sku,
          name: form.name,
          category: form.category,
          unit: form.unit,
          price: form.price,
          minStock: form.minStock,
        });
        toast.success(`Perubahan pada ${form.name.trim()} disimpan.`);
        resetForm();
        return;
      }

      const created = await addCatalogItem({
        sku: form.sku,
        name: form.name,
        category: form.category,
        unit: form.unit,
        price: form.price,
        minStock: form.minStock,
        initialStock: form.initialStock,
      });
      toast.success(`${created.name} (${created.sku}) ditambahkan ke katalog.`);
      resetForm();
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan item.');
    } finally {
      setIsSaving(false);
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
            {form.editingId ? 'Edit Item Katalog' : 'Tambah Item Baru'}
          </h2>
          {form.editingId && (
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
            value={form.sku}
            disabled={Boolean(form.editingId)}
            onChange={(e) => updateField('sku', e.target.value)}
            placeholder="Contoh: OLI-YAM-10"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm uppercase focus:border-light-primary focus:outline-none disabled:cursor-not-allowed disabled:bg-light-surface-container-low disabled:text-light-outline"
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
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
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
              value={form.category}
              onChange={(e) => {
                const nextCat = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  category: nextCat,
                  unit: getDefaultUnitForCategory(nextCat, activeCategories),
                }));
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
              value={form.unit}
              onChange={(e) => updateField('unit', e.target.value)}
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
            value={form.price}
            onChange={(e) => updateField('price', e.target.value)}
            placeholder="Contoh: 55000"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
          />
        </div>

        {!isServiceCategory(form.category, activeCategories) && (
          <div className={cn('grid gap-3', form.editingId ? 'grid-cols-1' : 'grid-cols-2')}>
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
                value={form.minStock}
                onChange={(e) => updateField('minStock', e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
              />
            </div>
            {!form.editingId && (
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
                  value={form.initialStock}
                  onChange={(e) => updateField('initialStock', e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
        >
          {isSaving ? (
            <span>Menyimpan...</span>
          ) : form.editingId ? (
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
        {isMobile ? (
          <div className="divide-y divide-light-outline-variant">
            {paginatedItems.map((item) => (
              <article
                key={item.id}
                className={cn(
                  'space-y-2.5 p-4',
                  form.editingId === item.id && 'bg-blue-50/40'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-light-outline">{item.sku}</p>
                    <p className="text-sm font-semibold text-light-on-surface">{item.name}</p>
                    <p className="mt-0.5 text-xs text-light-on-surface-variant">
                      {item.category} ({item.unit})
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-bold text-light-on-surface">
                      {formatRupiah(item.price)}
                    </p>
                    {item.costPrice !== undefined && (
                      <p className="text-[11px] text-light-on-surface-variant">
                        Modal: {formatRupiah(item.costPrice)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-light-surface-container px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={togglingId === item.id}
                    onClick={async () => {
                      setTogglingId(item.id);
                      try {
                        await updateCatalogItem(item.id, {
                          isActive: !item.isActive,
                        });
                        toast.info(
                          `${item.name} ${!item.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                        );
                      } catch (err) {
                        toast.error(err?.message || 'Gagal memperbarui status item.');
                      } finally {
                        setTogglingId(null);
                      }
                    }}
                    className={cn(
                      'min-h-9 flex-1 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50',
                      item.isActive
                        ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                        : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                    )}
                  >
                    {item.isActive ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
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
                    form.editingId === item.id && 'bg-blue-50/40'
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
                        disabled={togglingId === item.id}
                        onClick={async () => {
                          setTogglingId(item.id);
                          try {
                            await updateCatalogItem(item.id, {
                              isActive: !item.isActive,
                            });
                            toast.info(
                              `${item.name} ${!item.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                            );
                          } catch (err) {
                            toast.error(err?.message || 'Gagal memperbarui status item.');
                          } finally {
                            setTogglingId(null);
                          }
                        }}
                        className={cn(
                          'min-h-8 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50',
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
        )}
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
