import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useAuth } from '@/context/auth/useAuth';
import { useToast } from '@/context/toast/useToast';
import { PaginationBar } from '@/components/common/PaginationBar';
import { useIsMobile } from '@/hooks/ui/useIsMobile';
import { usePagination } from '@/hooks/ui/usePagination';
import { cn } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function MasterBranchesTab() {
  const { branches, addBranch, updateBranch } = useAuth();
  const toast = useToast();
  const isMobile = useIsMobile();

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const {
    currentPage,
    setPage,
    paginatedItems: paginatedBranches,
  } = usePagination(branches, ITEMS_PER_PAGE);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAddress('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingId) {
        await updateBranch(editingId, { name, address });
        toast.success(`Cabang ${name.trim()} diperbarui.`);
      } else {
        const created = await addBranch({ name, address });
        toast.success(`Cabang ${created.name} ditambahkan.`);
      }
      resetForm();
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan cabang.');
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
            {editingId ? 'Edit Cabang' : 'Tambah Cabang Baru'}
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
          <label
            htmlFor="branch-name"
            className="block text-xs font-semibold text-light-on-surface"
          >
            Nama Cabang
          </label>
          <input
            id="branch-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Sumber Urip 4 - Denpasar"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="branch-address"
            className="block text-xs font-semibold text-light-on-surface"
          >
            Lokasi / Alamat Singkat
          </label>
          <input
            id="branch-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Contoh: Jl. Gatot Subroto"
            className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
        >
          {editingId ? (
            <span>Simpan Perubahan Cabang</span>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Cabang</span>
            </>
          )}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm lg:col-span-8">
        {isMobile ? (
          <div className="divide-y divide-light-outline-variant">
            {paginatedBranches.map((branch) => (
              <article key={branch.id} className="space-y-2.5 p-4">
                <div>
                  <p className="text-sm font-semibold text-light-on-surface">{branch.name}</p>
                  <p className="mt-0.5 text-xs text-light-on-surface-variant">{branch.address}</p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(branch.id);
                      setName(branch.name);
                      setAddress(branch.address);
                    }}
                    aria-label={`Edit cabang ${branch.name}`}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-light-surface-container px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSaving || togglingId === branch.id}
                    onClick={async () => {
                      setTogglingId(branch.id);
                      try {
                        await updateBranch(branch.id, { isActive: branch.isActive === false });
                        toast.info(
                          `${branch.name} ${branch.isActive === false ? 'diaktifkan' : 'dinonaktifkan'}.`
                        );
                      } catch (err) {
                        toast.error(err?.message || 'Gagal memperbarui status cabang.');
                      } finally {
                        setTogglingId(null);
                      }
                    }}
                    className={cn(
                      'min-h-9 flex-1 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50',
                      branch.isActive !== false
                        ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                        : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                    )}
                  >
                    {branch.isActive !== false ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
              <tr>
                <th className="px-4 py-3">Nama Cabang</th>
                <th className="px-4 py-3">Alamat</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {paginatedBranches.map((branch) => (
                <tr key={branch.id} className="hover:bg-light-surface-container-low">
                  <td className="px-4 py-3 font-semibold text-light-on-surface">{branch.name}</td>
                  <td className="px-4 py-3 text-xs text-light-on-surface-variant">
                    {branch.address}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(branch.id);
                          setName(branch.name);
                          setAddress(branch.address);
                        }}
                        aria-label={`Edit cabang ${branch.name}`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-light-surface-container px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || togglingId === branch.id}
                        onClick={async () => {
                          setTogglingId(branch.id);
                          try {
                            await updateBranch(branch.id, { isActive: branch.isActive === false });
                            toast.info(
                              `${branch.name} ${branch.isActive === false ? 'diaktifkan' : 'dinonaktifkan'}.`
                            );
                          } catch (err) {
                            toast.error(err?.message || 'Gagal memperbarui status cabang.');
                          } finally {
                            setTogglingId(null);
                          }
                        }}
                        className={cn(
                          'min-h-8 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50',
                          branch.isActive !== false
                            ? 'bg-success-container text-on-success-container hover:bg-emerald-100'
                            : 'bg-light-error-container text-light-on-error-container hover:bg-red-100'
                        )}
                      >
                        {branch.isActive !== false ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <PaginationBar
          totalItems={branches.length}
          itemsPerPage={ITEMS_PER_PAGE}
          currentPage={currentPage}
          onPageChange={setPage}
          itemLabel="cabang"
          ariaLabel="Navigasi halaman cabang"
        />
      </div>
    </div>
  );
}
