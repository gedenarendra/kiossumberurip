export function filterSparepartItems(items = []) {
  return items.filter((item) => item.category !== 'Jasa' && !item.isService);
}

export function getRestockActionFlags(status) {
  return {
    canApprove: status === 'draft',
    canOrder: status === 'draft' || status === 'approved',
    canOrderPrimary: status === 'draft',
    canDelete: status === 'draft',
    canReceiveApi: status === 'approved' || status === 'ordered',
  };
}
