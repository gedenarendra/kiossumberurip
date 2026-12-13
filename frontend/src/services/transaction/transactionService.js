/**
 * Filter transactions by branch scope and search query (invoice number or customer name).
 */
export function filterTransactions(
  transactions,
  { branchScope = 'active', activeBranchId, search = '' }
) {
  const searchQuery = search.trim().toLowerCase();
  return transactions.filter((trx) => {
    if (branchScope === 'active' && trx.branchId !== activeBranchId) return false;
    if (!searchQuery) return true;
    return (
      trx.invoiceNumber.toLowerCase().includes(searchQuery) ||
      trx.customerName.toLowerCase().includes(searchQuery)
    );
  });
}
