import { Plus, Minus, Trash2, Receipt } from 'lucide-react';
import { getCartItemCount, getDiscountRatesForCustomer } from '@/services/transaction/cartService';
import { CUSTOMER_TYPES, PAYMENT_METHODS } from '@/data/appConfig';
import { cn, formatRupiah } from '@/lib/utils';

export function PosCartPanel({
  cart,
  posCheckout,
  onUpdateCheckout,
  discountRule,
  totals,
  activeCustomerConfig,
  changeAmount,
  isCashShort,
  shortfallAmount = 0,
  onUpdateQty,
  onUpdateDiscount,
  onRemoveFromCart,
  onSubmit,
}) {
  const { customerType, customerName, paymentMethod, paidAmountInput } = posCheckout;
  const totalItemCount = getCartItemCount(cart);
  const isNegotiable = customerType === 'umum' || customerType === 'pemerintahan';
  const activeFactor =
    discountRule?.isActive === false
      ? 0
      : Number(discountRule?.multiplierByType?.[customerType] ?? (customerType === 'umum' ? 0 : 1));

  return (
    <aside aria-label="Keranjang transaksi" className="lg:col-span-5 xl:col-span-4">
      <form
        onSubmit={onSubmit}
        className="rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
          <h2 className="font-headline text-base font-bold text-light-on-surface">Rincian Nota</h2>
          <span className="rounded-full bg-light-surface-container px-2.5 py-0.5 text-xs font-semibold text-light-on-surface tabular-nums">
            {totalItemCount} item
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <Receipt className="mx-auto h-8 w-8 text-light-outline/50" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-light-on-surface">
              Keranjang masih kosong
            </p>
            <p className="mt-1 text-xs text-light-on-surface-variant">
              Pilih suku cadang atau jasa servis dari katalog di sebelah kiri.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-light-outline-variant py-2">
            {cart.map((entry) => {
              const maxPct = Math.max(0, Number(entry.maxDiscountPct ?? 0));
              const defaultPct = Math.round(maxPct * activeFactor * 100) / 100;
              return (
                <li key={entry.itemId} className="space-y-1.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-light-on-surface">
                        {entry.name}
                      </p>
                      <p className="text-xs text-light-on-surface-variant tabular-nums">
                        {formatRupiah(entry.unitPrice)} / unit
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.itemId, -1)}
                        aria-label={`Kurangi jumlah ${entry.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold tabular-nums">
                        {entry.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.itemId, 1)}
                        aria-label={`Tambah jumlah ${entry.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromCart(entry.itemId)}
                        aria-label={`Hapus ${entry.name} dari keranjang`}
                        className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-light-outline hover:bg-light-error-container hover:text-light-on-error-container"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {maxPct > 0 && onUpdateDiscount && (
                    <div className="flex items-center justify-between gap-2 pl-0.5 text-[11px] text-light-on-surface-variant">
                      <span>
                        {isNegotiable
                          ? `Diskon item (maks ${maxPct}%):`
                          : `Diskon otomatis: ${defaultPct}%`}
                      </span>
                      {isNegotiable && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max={maxPct}
                            step="0.5"
                            aria-label={`Diskon persen ${entry.name}`}
                            value={entry.requestedDiscountPct ?? ''}
                            placeholder={String(defaultPct)}
                            onChange={(e) => onUpdateDiscount(entry.itemId, e.target.value)}
                            className="w-16 rounded-md border border-light-outline-variant bg-light-surface px-1.5 py-0.5 text-right text-xs text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none"
                          />
                          <span>%</span>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 space-y-3 border-t border-light-outline-variant pt-4">
          <div>
            <span
              id="pos-customer-type-label"
              className="block text-xs font-semibold text-light-on-surface"
            >
              Tipe Pelanggan
            </span>
            <div
              role="group"
              aria-labelledby="pos-customer-type-label"
              className="mt-1.5 grid grid-cols-2 overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container"
            >
              {CUSTOMER_TYPES.map((type, index) => {
                const typeRates = getDiscountRatesForCustomer(type.id, discountRule);
                const hasDiscount = typeRates.partsPercent > 0 || typeRates.servicePercent > 0;
                const isSelected = customerType === type.id;
                const isTopRow = index < 2;
                const isLeftCol = index % 2 === 0;
                return (
                  <button
                    key={type.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onUpdateCheckout({ customerType: type.id })}
                    className={cn(
                      'min-h-11 px-3 py-2 text-left text-xs font-semibold transition-colors',
                      isTopRow && 'border-b border-light-outline-variant',
                      isLeftCol && 'border-r border-light-outline-variant',
                      isSelected
                        ? type.id === 'umum'
                          ? 'bg-light-surface text-light-on-surface'
                          : 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                    )}
                  >
                    <span className="block">{type.label}</span>
                    <span className="block text-[10px] font-medium opacity-80 tabular-nums">
                      {discountRule?.multiplierByType
                        ? type.id === 'umum' || !hasDiscount
                          ? 'Harga Normal (0%)'
                          : `${typeRates.partsPercent}% Batas Produk`
                        : hasDiscount
                          ? `SC ${typeRates.partsPercent}% · Jasa ${typeRates.servicePercent}%`
                          : 'Harga Normal (0%)'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="pos-customer-name"
              className="block text-xs font-semibold text-light-on-surface"
            >
              Nama Pelanggan / Bengkel (Opsional)
            </label>
            <input
              id="pos-customer-name"
              type="text"
              value={customerName}
              onChange={(e) => onUpdateCheckout({ customerName: e.target.value })}
              placeholder={
                customerType === 'umum'
                  ? 'Contoh: Nama pelanggan'
                  : `Contoh: ${activeCustomerConfig.defaultName}`
              }
              className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pos-payment-method"
              className="block text-xs font-semibold text-light-on-surface"
            >
              Metode Pembayaran
            </label>
            <select
              id="pos-payment-method"
              value={paymentMethod}
              onChange={(e) => onUpdateCheckout({ paymentMethod: e.target.value })}
              className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {paymentMethod === 'Tunai' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pos-paid-amount"
                  className="block text-xs font-semibold text-light-on-surface"
                >
                  Uang Bayar (Rp)
                </label>
                {totals.total > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateCheckout({ paidAmountInput: String(totals.total) })}
                    className="text-[11px] font-semibold text-light-primary underline hover:text-light-primary-container"
                  >
                    Uang Pas
                  </button>
                )}
              </div>
              <input
                id="pos-paid-amount"
                type="number"
                min="0"
                step="500"
                value={paidAmountInput}
                onChange={(e) => onUpdateCheckout({ paidAmountInput: e.target.value })}
                placeholder={totals.total > 0 ? `Minimal ${totals.total}` : '0'}
                className="mt-1 min-h-10 w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-1.5 text-sm tabular-nums text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="mt-4 space-y-1.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 text-sm">
          <div className="flex justify-between text-light-on-surface-variant tabular-nums">
            <span>Subtotal</span>
            <span>{formatRupiah(totals.subtotal)}</span>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between text-success tabular-nums">
              <span>Diskon {activeCustomerConfig.label}</span>
              <span>-{formatRupiah(totals.discount)}</span>
            </div>
          )}
          {totals.partnerFeeAmount > 0 && (
            <div className="flex justify-between text-xs text-light-on-surface-variant tabular-nums">
              <span>Biaya Mitra (Info Toko)</span>
              <span>{formatRupiah(totals.partnerFeeAmount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-light-outline-variant pt-2 font-headline text-base font-bold text-light-primary tabular-nums">
            <span className="text-light-on-surface">Total</span>
            <span>{formatRupiah(totals.total)}</span>
          </div>
          {paymentMethod === 'Tunai' && cart.length > 0 && (
            <div
              className={cn(
                'flex justify-between text-xs font-semibold tabular-nums',
                isCashShort ? 'text-light-error' : 'text-success'
              )}
            >
              <span>{isCashShort ? 'Kurang Bayar' : 'Kembalian'}</span>
              <span>
                {isCashShort ? formatRupiah(shortfallAmount) : formatRupiah(changeAmount)}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={cart.length === 0}
          className="mt-5 min-h-11 w-full rounded-lg bg-light-primary px-4 py-2.5 text-sm font-semibold text-light-on-primary transition-colors hover:bg-light-primary-container disabled:opacity-40"
        >
          Simpan &amp; Cetak Nota
        </button>
      </form>
    </aside>
  );
}
