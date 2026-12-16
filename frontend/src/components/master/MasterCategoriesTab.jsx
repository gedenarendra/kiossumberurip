import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useStore } from '@/context/store/useStore';
import { useToast } from '@/context/toast/useToast';
import { PaginationBar } from '@/components/common/PaginationBar';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { usePagination } from '@/hooks/ui/usePagination';
import { cn } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function MasterCategoriesTab() {
  const { categories, addCategory, updateCategory } = useStore();
  const toast = useToast();
  const isMobile = useIsMobile();

  const [name, setName] = useState('');
  const [isService, setIsService] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const {
    currentPage,
    setPage,
    paginatedItems: paginatedCategories,
  } = usePagination(categories, ITEMS_PER_PAGE);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const created = await addCategory({ name, isService });
      toast.success(`Kategori "${created.name}" ditambahkan.`);
      setName('');
      setIsService(false);
    } catch (err) {
      toast.error(err?.message || 'Gagal menambah kategori.');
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
        <h2 className="font-headline text-base font-bold text-light-on-surface">Tambah Kategori</h2>

        <div>
          <label htmlFor="cat-name" className="block text-xs font-semibold text-light-on-surface">
            Nama Kategori
          </label>
          <input
            id="cat-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Aksesoris"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-light-on-surface">
          <input
            type="checkbox"
            checked={isService}
            onChange={(e) => setIsService(e.target.checked)}
            className="h-4 w-4 accent-light-primary"
          />
          <span>Kategori layanan/jasa (tanpa pengurangan stok)</span>
        </label>

        <button
          type="submit"
          disabled={isSaving}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{isSaving ? 'Menyimpan...' : 'Simpan Kategori'}</span>
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm lg:col-span-8">
        {isMobile ? (
          <div className="divide-y divide-light-outline-variant">
            {paginatedCategories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-light-on-surface">{cat.name}</p>
                  <p className="mt-0.5 text-xs text-light-on-surface-variant">
                    {cat.isService ? 'Jasa / Non-Stok' : 'Barang Fisik'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={togglingId === cat.id}
                  onClick={async () => {
                    setTogglingId(cat.id);
                    try {
                      await updateCategory(cat.id, { isActive: !cat.isActive });
                      toast.info(
                        `Kategori "${cat.name}" ${!cat.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                      );
                    } catch (err) {
                      toast.error(err?.message || 'Gagal memperbarui status kategori.');
                    } finally {
                      setTogglingId(null);
                    }
                  }}
                  className={cn(
                    'min-h-8 shrink-0 rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50',
                    cat.isActive
                      ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                      : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                  )}
                >
                  {cat.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
              <tr>
                <th className="px-4 py-3">Nama Kategori</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {paginatedCategories.map((cat) => (
                <tr key={cat.id} className="hover:bg-light-surface-container-low">
                  <td className="px-4 py-3 font-semibold text-light-on-surface">{cat.name}</td>
                  <td className="px-4 py-3 text-xs text-light-on-surface-variant">
                    {cat.isService ? 'Jasa / Non-Stok' : 'Barang Fisik'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={togglingId === cat.id}
                      onClick={async () => {
                        setTogglingId(cat.id);
                        try {
                          await updateCategory(cat.id, { isActive: !cat.isActive });
                          toast.info(
                            `Kategori "${cat.name}" ${!cat.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                          );
                        } catch (err) {
                          toast.error(err?.message || 'Gagal memperbarui status kategori.');
                        } finally {
                          setTogglingId(null);
                        }
                      }}
                      className={cn(
                        'min-h-8 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50',
                        cat.isActive
                          ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                          : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                      )}
                    >
                      {cat.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <PaginationBar
          totalItems={categories.length}
          itemsPerPage={ITEMS_PER_PAGE}
          currentPage={currentPage}
          onPageChange={setPage}
          itemLabel="kategori"
          ariaLabel="Navigasi halaman kategori"
        />
      </div>
    </div>
  );
}
