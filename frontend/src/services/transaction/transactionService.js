import { DEFAULT_DISCOUNT_RULE } from '@/data/appConfig';
import { CUSTOMER_TYPES } from '@/data/appConfig';
import { isPositiveInteger } from '@/lib/utils';
import { calculateCartTotals } from '@/services/transaction/cartService';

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

/**
 * Validate cart items, payment amount, deduct branch stock, and create a new transaction record.
 */
export function processTransaction(
  items,
  transactions,
  {
    branchId,
    branchName,
    cashierName,
    customerType,
    customerName,
    paymentMethod,
    paidAmount,
    cartItems,
  },
  discountRule = DEFAULT_DISCOUNT_RULE
) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error('Keranjang transaksi masih kosong.');
  }

  const nextItems = items.map((item) => ({
    ...item,
    stockByBranch: { ...item.stockByBranch },
  }));

  const lineItems = [];

  for (const entry of cartItems) {
    if (!isPositiveInteger(entry.qty)) {
      throw new Error(`Jumlah untuk ${entry.name} harus bilangan bulat positif.`);
    }
    const targetItem = nextItems.find((item) => item.id === entry.itemId);
    if (!targetItem) {
      throw new Error(`Item ${entry.name} tidak ditemukan di katalog.`);
    }
    if (targetItem.category !== 'Jasa') {
      const currentStock = Number(targetItem.stockByBranch[branchId] ?? 0);
      if (currentStock < entry.qty) {
        throw new Error(
          `Stok ${targetItem.name} di ${branchName} tidak mencukupi (tersedia ${currentStock}).`
        );
      }
      targetItem.stockByBranch[branchId] = currentStock - entry.qty;
    }

    lineItems.push({
      itemId: targetItem.id,
      sku: targetItem.sku,
      name: targetItem.name,
      category: targetItem.category,
      qty: entry.qty,
      unitPrice: targetItem.price,
      subtotal: targetItem.price * entry.qty,
    });
  }

  const { subtotal, discount, total } = calculateCartTotals(
    lineItems,
    customerType,
    discountRule
  );

  let resolvedPaid = total;
  let changeAmount = 0;
  if (paymentMethod === 'Tunai') {
    const parsedPaid = Number(paidAmount);
    if (!Number.isFinite(parsedPaid) || parsedPaid < total) {
      throw new Error('Uang bayar tunai tidak boleh kurang dari total tagihan.');
    }
    resolvedPaid = Math.round(parsedPaid);
    changeAmount = resolvedPaid - total;
  }

  const invoiceSequence = String(transactions.length + 1).padStart(3, '0');
  const currentDate = new Date();
  const dateStamp = `${currentDate.getFullYear()}${String(currentDate.getMonth() + 1).padStart(2, '0')}${String(
    currentDate.getDate()
  ).padStart(2, '0')}`;

  const defaultCustomerName =
    CUSTOMER_TYPES.find((type) => type.id === customerType)?.defaultName || 'Pelanggan Umum';

  const transaction = {
    id: `trx-${Date.now()}`,
    invoiceNumber: `KSU-${dateStamp}-${invoiceSequence}`,
    branchId,
    branchName,
    cashierName: cashierName || 'Kasir',
    customerType,
    customerName: String(customerName || '').trim() || defaultCustomerName,
    paymentMethod,
    items: lineItems,
    subtotal,
    discount,
    total,
    paidAmount: resolvedPaid,
    changeAmount,
    status: 'Selesai',
    createdAt: currentDate.toISOString(),
  };

  return {
    transaction,
    nextItems,
    nextTransactions: [transaction, ...transactions],
  };
}

/**
 * Cancel an existing transaction, mark its status 'Dibatalkan', and restore branch stock.
 */
export function cancelTransactionById(items, transactions, transactionId) {
  const targetTransaction = transactions.find((trx) => trx.id === transactionId);
  if (!targetTransaction) {
    throw new Error('Transaksi tidak ditemukan.');
  }
  if (targetTransaction.status === 'Dibatalkan') {
    throw new Error('Transaksi ini sudah dibatalkan sebelumnya.');
  }

  const nextItems = items.map((item) => {
    const cancelledLineItem = targetTransaction.items.find(
      (lineItem) => lineItem.itemId === item.id
    );
    if (!cancelledLineItem || item.category === 'Jasa') return item;
    const currentStock = Number(item.stockByBranch[targetTransaction.branchId] ?? 0);
    return {
      ...item,
      stockByBranch: {
        ...item.stockByBranch,
        [targetTransaction.branchId]: currentStock + cancelledLineItem.qty,
      },
    };
  });

  const cancelled = { ...targetTransaction, status: 'Dibatalkan' };
  const nextTransactions = transactions.map((trx) =>
    trx.id === transactionId ? cancelled : trx
  );

  return { cancelled, nextItems, nextTransactions };
}
