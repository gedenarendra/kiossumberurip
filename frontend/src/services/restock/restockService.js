import { DEFAULT_BRANCHES } from '@/services/auth/sessionHelpers';
import { isPositiveInteger } from '@/lib/utils';

/**
 * Validate and create a new restock draft.
 */
export function buildRestockDraft(
  items,
  restockDrafts,
  { branchId, itemId, qty, supplier, note },
  branches = DEFAULT_BRANCHES
) {
  const parsedQty = Number(qty);
  if (!isPositiveInteger(parsedQty)) {
    throw new Error('Jumlah restock harus bilangan bulat positif.');
  }
  const cleanSupplier = String(supplier || '').trim();
  if (!cleanSupplier) {
    throw new Error('Nama pemasok wajib diisi.');
  }
  const targetItem = items.find((i) => i.id === itemId);
  const targetBranch = branches.find((b) => b.id === Number(branchId));
  if (!targetItem || !targetBranch) {
    throw new Error('Cabang atau barang tidak valid.');
  }

  const draft = {
    id: `rst-${Date.now()}`,
    branchId: targetBranch.id,
    branchName: targetBranch.name,
    itemId: targetItem.id,
    itemName: targetItem.name,
    sku: targetItem.sku,
    qty: parsedQty,
    supplier: cleanSupplier,
    status: 'Draft',
    note: String(note || '').trim(),
    createdAt: new Date().toISOString(),
  };

  return { draft, nextDrafts: [draft, ...restockDrafts] };
}

/**
 * Advance restock draft status and increment branch stock when marked 'Diterima'.
 */
export function advanceRestockDraft(items, restockDrafts, draftId, nextStatus) {
  const target = restockDrafts.find((d) => d.id === draftId);
  if (!target) {
    return { nextItems: items, nextDrafts: restockDrafts };
  }

  let nextItems = items;
  if (nextStatus === 'Diterima' && target.status !== 'Diterima') {
    nextItems = items.map((item) => {
      if (item.id !== target.itemId) return item;
      const current = Number(item.stockByBranch[target.branchId] ?? 0);
      return {
        ...item,
        stockByBranch: {
          ...item.stockByBranch,
          [target.branchId]: current + target.qty,
        },
      };
    });
  }

  const nextDrafts = restockDrafts.map((d) =>
    d.id === draftId ? { ...d, status: nextStatus } : d
  );

  return { nextItems, nextDrafts };
}

export function filterSparepartItems(items = []) {
  return items.filter((item) => item.category !== 'Jasa' && !item.isService);
}

export function getRestockActionFlags(status) {
  return {
    canSubmitMock: status === 'Draft',
    canApprove: status === 'draft',
    canOrder: status === 'draft' || status === 'approved',
    canOrderPrimary: status === 'draft',
    canDelete: status === 'draft',
    canReceiveApi: status === 'approved' || status === 'ordered',
    canReceiveMock: status === 'Draft' || status === 'Diajukan',
  };
}
