import { useRef, useState } from 'react';
import { ClipboardPlus, Check, Sparkles, Trash2 } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { PaginationBar } from '@/components/common/PaginationBar';
import { usePagination } from '@/hooks/ui/usePagination';
import { useAuth } from '@/context/auth/useAuth';
import { useStore } from '@/context/store/useStore';
import { useToast } from '@/context/toast/useToast';
import { filterSparepartItems, getRestockActionFlags } from '@/services/restock/restockService';
import { RESTOCK_STATUS_STYLES } from '@/data/appConfig';
import { cn } from '@/lib/utils';

const ITEMS_PER_PAGE = 7;

export function AdminRestockPage() {
  const { branches } = useAuth();
  const {
    items,
    restockDrafts,
    createRestockDraft,
    createRestockFromRecommendations,
    updateRestockStatus,
    receiveRestockDraft,
    deleteRestockDraft,
  } = useStore();
  const toast = useToast();

  const spareparts = filterSparepartItems(items);

  const [branchId, setBranchId] = useState('');
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('10');
  const [supplier, setSupplier] = useState('');
  const [note, setNote] = useState('');
  const [isGeneratingDrafts, setIsGeneratingDrafts] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const isCreatingRef = useRef(false);
  const isGeneratingDraftsRef = useRef(false);
  const busyDraftIdsRef = useRef(new Set());

  const effectiveBranchId = branchId || String(branches[0]?.id || 1);
  const effectiveItemId = itemId || spareparts[0]?.id || '';

  const {
    currentPage,
    setPage,
    resetPage,
    paginatedItems: paginatedDrafts,
  } = usePagination(restockDrafts, ITEMS_PER_PAGE);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (isCreatingRef.current) return;
    isCreatingRef.current = true;
    setIsCreating(true);
    try {
      const created = await createRestockDraft(
        {
          branchId: effectiveBranchId,
          itemId: effectiveItemId,
          qty: Number(qty),
          supplier,
          note,
        },
        branches
      );
      toast.success(`Draf restock ${created.itemName} untuk ${created.branchName} dibuat.`);
      setSupplier('');
      setNote('');
      resetPage();
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat draf restock.');
    } finally {
      isCreatingRef.current = false;
      setIsCreating(false);
    }
  };

  const runDraftAction = async (draftId, actionType, fn) => {
    if (busyDraftIdsRef.current.has(draftId)) return;
    busyDraftIdsRef.current.add(draftId);
    setBusyAction({ id: draftId, type: actionType });
    try {
      await fn();
    } finally {
      busyDraftIdsRef.current.delete(draftId);
      setBusyAction((prev) => (prev?.id === draftId ? null : prev));
    }
  };

  const handleAdvanceStatus = (draft, nextStatus) =>
    runDraftAction(draft.id, nextStatus, async () => {
      try {
        await updateRestockStatus(draft.id, nextStatus);
        if (nextStatus === 'Diterima') {
          toast.success(
            `Stok ${draft.itemName} (+${draft.qty}) ditambahkan ke ${draft.branchName}.`
          );
        } else if (nextStatus === 'ordered') {
          toast.success(
            `Draf restock ${draft.itemName} (+${draft.qty}) dipesan untuk ${draft.branchName}.`
          );
        } else {
          toast.info(`Status restock ${draft.sku} diubah menjadi ${nextStatus}.`);
        }
      } catch (err) {
        toast.error(err?.message || 'Gagal memperbarui status draf restock.');
      }
    });

  const handleReceive = (draft) =>
    runDraftAction(draft.id, 'receive', async () => {
      try {
        const received = await receiveRestockDraft(draft.id);
        const addedQty = received?.receivedQty ?? draft.qty;
        toast.success(`Stok ${draft.itemName} (+${addedQty}) ditambahkan ke ${draft.branchName}.`);
      } catch (err) {
        toast.error(err?.message || 'Gagal menandai draf restock diterima.');
      }
    });

  const handleDelete = (draft) =>
    runDraftAction(draft.id, 'delete', async () => {
      try {
        await deleteRestockDraft(draft.id);
        toast.info(`Draf restock ${draft.itemName} dihapus.`);
      } catch (err) {
        toast.error(err?.message || 'Gagal menghapus draf restock.');
      }
    });

  const handleGenerateDrafts = async () => {
    if (isGeneratingDraftsRef.current) return;
    isGeneratingDraftsRef.current = true;
    setIsGeneratingDrafts(true);
    try {
      const result = await createRestockFromRecommendations({
        statusRestock: ['Habis'],
        skipExisting: true,
      });
      toast.success(
        `${result.created.length} draf restock otomatis dibuat (${result.skippedCount} dilewati).`
      );
      resetPage();
    } catch (err) {
      toast.error(err?.message || 'Gagal membuat draf restock otomatis.');
    } finally {
      isGeneratingDraftsRef.current = false;
      setIsGeneratingDrafts(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title="Draf Restock Pemasok"
          description='Ajukan pengadaan suku cadang ke pemasok. Menandai "Diterima" otomatis menambah stok cabang terkait.'
          actions={
            <button
              type="button"
              disabled={isGeneratingDrafts}
              onClick={handleGenerateDrafts}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-light-primary px-3.5 py-2 text-xs font-semibold text-light-on-primary transition-colors hover:bg-light-primary-container disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isGeneratingDrafts ? 'Membuat Draf...' : 'Buat Draf Otomatis'}</span>
            </button>
          }
        />

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Create Draft Form */}
          <form
            onSubmit={handleCreate}
            className="h-fit space-y-3.5 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm lg:col-span-4"
          >
            <h2 className="font-headline text-base font-bold text-light-on-surface">
              Buat Pengajuan Baru
            </h2>

            <div>
              <label
                htmlFor="restock-branch"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Cabang Tujuan
              </label>
              <select
                id="restock-branch"
                value={effectiveBranchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
              >
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="restock-item"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Suku Cadang
              </label>
              <select
                id="restock-item"
                value={effectiveItemId}
                onChange={(e) => setItemId(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
              >
                {spareparts.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} - {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="restock-qty"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Jumlah Pengadaan
              </label>
              <input
                id="restock-qty"
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums focus:border-light-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="restock-supplier"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Nama Pemasok
              </label>
              <input
                id="restock-supplier"
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Contoh: PT Astra Otoparts Denpasar"
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm focus:border-light-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="restock-note"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Catatan (Opsional)
              </label>
              <textarea
                id="restock-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Keterangan tambahan untuk gudang..."
                className="mt-1 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-sm focus:border-light-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
              <span>{isCreating ? 'Menyimpan...' : 'Simpan Draf Restock'}</span>
            </button>
          </form>

          {/* Draft List */}
          <div className="space-y-3 lg:col-span-8">
            {restockDrafts.length === 0 ? (
              <EmptyState
                className="p-10"
                title="Belum ada draf restock."
                description="Gunakan formulir di sebelah kiri untuk membuat pengajuan pengadaan baru."
              />
            ) : (
              <>
                {paginatedDrafts.map((draft) => {
                  const actions = getRestockActionFlags(draft.status);
                  const isBusy = busyAction?.id === draft.id;
                  const busyType = isBusy ? busyAction.type : null;
                  return (
                    <article
                      key={draft.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                              RESTOCK_STATUS_STYLES[draft.status] || RESTOCK_STATUS_STYLES.Draft
                            )}
                          >
                            {draft.status}
                          </span>
                          <span className="font-mono text-[11px] text-light-outline">
                            {draft.sku}
                          </span>
                          <span className="text-xs font-medium text-light-on-surface-variant">
                            {draft.branchName}
                          </span>
                        </div>
                        <h3 className="font-headline text-sm font-bold text-light-on-surface">
                          {draft.itemName} ({draft.qty} unit)
                        </h3>
                        <p className="text-xs text-light-on-surface-variant">
                          Pemasok: {draft.supplier}
                        </p>
                        {draft.note && (
                          <p className="text-xs text-light-outline">Catatan: {draft.note}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        {actions.canApprove && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdvanceStatus(draft, 'approved')}
                            className="min-h-9.5 rounded-lg bg-light-surface-container px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {busyType === 'approved' ? 'Menyimpan...' : 'Setujui'}
                          </button>
                        )}
                        {actions.canOrder && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdvanceStatus(draft, 'ordered')}
                            className={
                              actions.canOrderPrimary
                                ? 'inline-flex min-h-9.5 items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40'
                                : 'min-h-9.5 rounded-lg bg-light-surface-container px-3 py-1.5 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-high disabled:cursor-not-allowed disabled:opacity-40'
                            }
                          >
                            {actions.canOrderPrimary && (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{busyType === 'ordered' ? 'Menyimpan...' : 'Pesan'}</span>
                          </button>
                        )}
                        {actions.canDelete && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(draft)}
                            aria-label={`Hapus draf ${draft.itemName}`}
                            className="inline-flex min-h-9.5 items-center gap-1 rounded-lg bg-light-error-container px-3 py-1.5 text-xs font-semibold text-light-on-error-container hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{busyType === 'delete' ? 'Menghapus...' : 'Hapus'}</span>
                          </button>
                        )}
                        {actions.canReceiveApi && (
                          <button
                            type="button"
                            onClick={() => handleReceive(draft)}
                            disabled={isBusy}
                            className="inline-flex min-h-9.5 items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {busyType === 'receive' ? 'Menyimpan...' : 'Tandai Diterima'}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
                <PaginationBar
                  totalItems={restockDrafts.length}
                  itemsPerPage={ITEMS_PER_PAGE}
                  currentPage={currentPage}
                  onPageChange={setPage}
                  itemLabel="draf restock"
                  ariaLabel="Navigasi halaman draf restock"
                  className="rounded-2xl border shadow-sm"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
