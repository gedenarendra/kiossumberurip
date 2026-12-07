import { useState } from 'react';
import { Store } from 'lucide-react';
import { useAuth } from '@/context/auth/AuthContext';
import { useStore } from '@/context/store/StoreContext';
import { useToast } from '@/context/toast/ToastContext';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { ReceiptModal } from '@/components/ReceiptModal';
import { PosCatalogPanel } from '@/components/pos/PosCatalogPanel';
import { PosCartPanel } from '@/components/pos/PosCartPanel';
import { usePagination } from '@/hooks/ui/usePagination';
import {
  calculateCartTotals,
  filterPosItems,
  getDiscountRatesForCustomer,
} from '@/hooks/transaction/cartHooks';
import { CUSTOMER_TYPES } from '@/data/appConfig';
import { formatRupiah } from '@/lib/utils';

const POS_ITEMS_PER_PAGE = 6;

export function PosPage() {
  const { user, activeBranch } = useAuth();
  const {
    items,
    categories,
    discountRule,
    cart,
    posCheckout,
    updatePosCheckout,
    addToCart,
    updateCartQty,
    removeFromCart,
    createTransaction,
  } = useStore();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const { customerType, customerName, paymentMethod, paidAmountInput } = posCheckout;

  const branchId = activeBranch?.id || 1;
  const categoryTabs = ['Semua', ...categories.filter((c) => c.isActive).map((c) => c.name)];
  const filteredItems = filterPosItems(items, { search, category: categoryFilter });
  const {
    currentPage,
    setPage,
    resetPage,
    paginatedItems,
  } = usePagination(filteredItems, POS_ITEMS_PER_PAGE);

  const totals = calculateCartTotals(cart, customerType, discountRule);
  const activeCustomerConfig =
    CUSTOMER_TYPES.find((c) => c.id === customerType) || CUSTOMER_TYPES[0];
  const activeRates = getDiscountRatesForCustomer(customerType, discountRule);

  const numericPaid =
    paymentMethod === 'Tunai' ? Number(paidAmountInput || 0) : totals.total;
  const changeAmount = Math.max(0, Math.round(numericPaid) - totals.total);
  const isCashShort =
    paymentMethod === 'Tunai' && cart.length > 0 && numericPaid < totals.total;

  const handleAddToCart = (item) => {
    try {
      addToCart(item, branchId, activeBranch?.name);
    } catch (err) {
      toast.error(err?.message || 'Gagal menambahkan item.');
    }
  };

  const handleUpdateQty = (itemId, delta) => {
    try {
      updateCartQty(itemId, branchId, delta);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengubah jumlah item.');
    }
  };

  const handleCheckout = (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Keranjang transaksi masih kosong.');
      return;
    }
    if (paymentMethod === 'Tunai') {
      const parsedPaid = Number(paidAmountInput);
      if (paidAmountInput === '' || !Number.isFinite(parsedPaid) || parsedPaid < totals.total) {
        toast.error('Uang bayar tunai tidak boleh kurang dari total tagihan.');
        return;
      }
    }
    setConfirmOpen(true);
  };

  const handleConfirmCreate = () => {
    try {
      const created = createTransaction({
        branchId,
        branchName: activeBranch?.name || 'Cabang Utama',
        cashierName: user?.name || 'Kasir',
        customerType,
        customerName,
        paymentMethod,
        paidAmount: paymentMethod === 'Tunai' ? Number(paidAmountInput) : totals.total,
        cartItems: cart,
      });
      setConfirmOpen(false);
      setActiveReceipt(created);
      toast.success(`Nota ${created.invoiceNumber} berhasil disimpan.`);
    } catch (err) {
      setConfirmOpen(false);
      toast.error(err?.message || 'Gagal menyimpan transaksi.');
    }
  };

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Kasir (POS) Bengkel"
          topContent={
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface px-3 py-1 text-xs font-semibold text-light-on-surface">
              <Store className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Cabang Aktif: {activeBranch?.name}</span>
            </div>
          }
          actions={
            <p className="text-xs text-light-on-surface-variant">
              {discountRule?.isActive === false
                ? 'Aturan diskon pelanggan sedang nonaktif.'
                : customerType === 'umum'
                  ? 'Pilih tipe pelanggan (Mitra Rekanan, Keluarga, atau Pemerintahan) untuk diskon otomatis.'
                  : `${activeCustomerConfig.label} mendapat diskon Suku Cadang ${activeRates.partsPercent}% & Jasa ${activeRates.servicePercent}%.`}
            </p>
          }
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <PosCatalogPanel
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              resetPage();
            }}
            categoryFilter={categoryFilter}
            onCategoryChange={(cat) => {
              setCategoryFilter(cat);
              resetPage();
            }}
            categoryTabs={categoryTabs}
            onResetFilters={() => {
              setSearch('');
              setCategoryFilter('Semua');
              resetPage();
            }}
            filteredItems={filteredItems}
            paginatedItems={paginatedItems}
            currentPage={currentPage}
            onPageChange={setPage}
            itemsPerPage={POS_ITEMS_PER_PAGE}
            branchId={branchId}
            activeCustomerLabel={activeCustomerConfig.label}
            activeRates={activeRates}
            onAddToCart={handleAddToCart}
          />

          <PosCartPanel
            cart={cart}
            posCheckout={posCheckout}
            onUpdateCheckout={updatePosCheckout}
            discountRule={discountRule}
            totals={totals}
            activeCustomerConfig={activeCustomerConfig}
            numericPaid={numericPaid}
            changeAmount={changeAmount}
            isCashShort={isCashShort}
            onUpdateQty={handleUpdateQty}
            onRemoveFromCart={removeFromCart}
            onSubmit={handleCheckout}
          />
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        title="Konfirmasi Pembuatan Nota"
        message="Yakin ingin membuat nota untuk transaksi ini?"
        details={[
          { label: 'Tipe Pelanggan', value: activeCustomerConfig.label },
          { label: 'Metode Pembayaran', value: paymentMethod },
          { label: 'Total Tagihan', value: formatRupiah(totals.total) },
          ...(paymentMethod === 'Tunai'
            ? [{ label: 'Kembalian', value: formatRupiah(changeAmount) }]
            : []),
        ]}
        confirmLabel="Ya, Buat Nota"
        cancelLabel="Batal"
        onConfirm={handleConfirmCreate}
        onCancel={() => setConfirmOpen(false)}
      />

      <ReceiptModal transaction={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </Layout>
  );
}
