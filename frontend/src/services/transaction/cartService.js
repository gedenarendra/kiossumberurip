import { DEFAULT_DISCOUNT_RULE } from '@/data/appConfig';

/**
 * Filter active catalog items by category and search query for POS.
 */
export function filterPosItems(items, { search = '', category = 'Semua' }) {
  const searchQuery = search.trim().toLowerCase();
  return items.filter((item) => {
    if (!item.isActive) return false;
    if (category !== 'Semua' && item.category !== category && item.categoryName !== category) {
      return false;
    }
    if (!searchQuery) return true;
    return (
      item.name.toLowerCase().includes(searchQuery) || item.sku.toLowerCase().includes(searchQuery)
    );
  });
}

/**
 * Add an item to cart after validating available branch stock.
 */
export function addItemToCart(cart, item, branchId, branchName) {
  const branchStock = Number(item.stockByBranch[branchId] ?? 0);
  if (item.category !== 'Jasa' && branchStock <= 0) {
    throw new Error(`Stok ${item.name} di ${branchName} sedang habis.`);
  }

  const existingCartItem = cart.find((cartItem) => cartItem.itemId === item.id);
  if (existingCartItem) {
    if (item.category !== 'Jasa' && existingCartItem.qty + 1 > branchStock) {
      throw new Error(`Maksimal stok tersedia di cabang ini adalah ${branchStock}.`);
    }
    return cart.map((cartItem) =>
      cartItem.itemId === item.id ? { ...cartItem, qty: cartItem.qty + 1 } : cartItem
    );
  }

  return [
    ...cart,
    {
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unitPrice: item.price,
      maxDiscountPct: Number(item.maxDiscountPct ?? item.discount_percentage ?? 0),
      qty: 1,
    },
  ];
}

/**
 * Update cart item quantity by delta, validating branch stock or removing when <= 0.
 */
export function updateCartItemQty(cart, items, itemId, branchId, delta) {
  const catalogItem = items.find((item) => item.id === itemId);
  const branchStock = Number(catalogItem?.stockByBranch[branchId] ?? 0);

  return cart
    .map((entry) => {
      if (entry.itemId !== itemId) return entry;
      const nextQty = entry.qty + delta;
      if (nextQty <= 0) return null;
      if (catalogItem?.category !== 'Jasa' && nextQty > branchStock) {
        throw new Error(`Stok tersedia hanya ${branchStock}.`);
      }
      return { ...entry, qty: nextQty };
    })
    .filter(Boolean);
}

export function updateCartItemDiscount(cart, itemId, rawDiscountPct) {
  return cart.map((entry) => {
    if (entry.itemId !== itemId) return entry;
    if (rawDiscountPct === '' || rawDiscountPct === null || rawDiscountPct === undefined) {
      const next = { ...entry };
      delete next.requestedDiscountPct;
      return next;
    }
    const maxPct = Math.max(0, Number(entry.maxDiscountPct ?? 0));
    const parsed = Number(rawDiscountPct);
    const clamped = Number.isFinite(parsed) ? Math.min(Math.max(0, parsed), maxPct) : 0;
    return { ...entry, requestedDiscountPct: clamped };
  });
}

/**
 * Resolve active parts & service discount percentages for a customer type.
 */
export function getDiscountRatesForCustomer(customerType, discountRule = DEFAULT_DISCOUNT_RULE) {
  if (!customerType || customerType === 'umum' || discountRule?.isActive === false) {
    return { partsPercent: 0, servicePercent: 0 };
  }
  const rates = discountRule?.ratesByType?.[customerType];
  return {
    partsPercent: Math.max(0, Number(rates?.partsPercent ?? 0)),
    servicePercent: Math.max(0, Number(rates?.servicePercent ?? 0)),
  };
}

/**
 * Calculate cart subtotal, split parts/service discount, and final total.
 */
export function calculateCartTotals(cartItems, customerType, discountRule = DEFAULT_DISCOUNT_RULE) {
  let subtotal = 0;
  let partsSubtotal = 0;
  let serviceSubtotal = 0;

  // Mode data-driven (selaras backend): pakai product.discount_percentage × pengali discount_rules.
  if (discountRule?.multiplierByType) {
    let partsDiscount = 0;
    let serviceDiscount = 0;
    const factor =
      discountRule.isActive === false
        ? 0
        : Number(discountRule.multiplierByType[customerType] ?? 0);

    for (const entry of cartItems) {
      const lineSubtotal = entry.subtotal ?? entry.unitPrice * entry.qty;
      subtotal += lineSubtotal;
      const productMax = Math.max(0, Number(entry.maxDiscountPct ?? 0));
      const hasCustomPct =
        entry.requestedDiscountPct !== undefined &&
        entry.requestedDiscountPct !== '' &&
        entry.requestedDiscountPct !== null &&
        discountRule.isActive !== false;
      const itemPct = hasCustomPct
        ? Math.min(Math.max(0, Number(entry.requestedDiscountPct) || 0), productMax)
        : Math.min(productMax * factor, 100);
      const lineDiscount = Math.round(lineSubtotal * (itemPct / 100));
      if (entry.category === 'Jasa') {
        serviceSubtotal += lineSubtotal;
        serviceDiscount += lineDiscount;
      } else {
        partsSubtotal += lineSubtotal;
        partsDiscount += lineDiscount;
      }
    }

    const discount = partsDiscount + serviceDiscount;
    return {
      subtotal,
      discount,
      partsDiscount,
      serviceDiscount,
      total: Math.max(0, subtotal - discount),
    };
  }

  for (const entry of cartItems) {
    const lineSubtotal = entry.subtotal ?? entry.unitPrice * entry.qty;
    subtotal += lineSubtotal;
    if (entry.category === 'Jasa') {
      serviceSubtotal += lineSubtotal;
    } else {
      partsSubtotal += lineSubtotal;
    }
  }

  const { partsPercent, servicePercent } = getDiscountRatesForCustomer(customerType, discountRule);
  const partsDiscount = Math.round(partsSubtotal * (partsPercent / 100));
  const serviceDiscount = Math.round(serviceSubtotal * (servicePercent / 100));
  const discount = partsDiscount + serviceDiscount;

  return {
    subtotal,
    discount,
    partsDiscount,
    serviceDiscount,
    total: Math.max(0, subtotal - discount),
  };
}

/**
 * Reconcile backend discount quote with local cart totals fallback.
 */
export function reconcilePosTotals(localTotals, backendQuote) {
  if (!backendQuote?.totals) {
    return localTotals;
  }
  return {
    subtotal: Number(backendQuote.totals.grossAmount ?? localTotals.subtotal),
    discount: Number(backendQuote.totals.totalDiscountAmount ?? localTotals.discount),
    total: Number(backendQuote.totals.amountDue ?? localTotals.total),
    partnerFeeAmount: Number(backendQuote.totals.partnerFeeAmount ?? 0),
  };
}

/**
 * Compute paid amount, change, and cash shortfall for POS checkout.
 */
export function computePaymentSummary({ paymentMethod, paidAmountInput, total, cartLength }) {
  const numericPaid = paymentMethod === 'Tunai' ? Number(paidAmountInput || 0) : total;
  const changeAmount = Math.max(0, Math.round(numericPaid) - total);
  const isCashShort = paymentMethod === 'Tunai' && cartLength > 0 && numericPaid < total;
  const shortfallAmount = isCashShort ? total - Math.max(0, Math.round(numericPaid)) : 0;
  return { numericPaid, changeAmount, isCashShort, shortfallAmount };
}

export function getCartItemCount(cart = []) {
  return cart.reduce((sum, item) => sum + item.qty, 0);
}

/**
 * Validate POS checkout form before opening confirmation modal.
 */
export function validatePosCheckout({ cartLength, paymentMethod, paidAmountInput, total }) {
  if (cartLength === 0) {
    return 'Keranjang transaksi masih kosong.';
  }
  if (paymentMethod === 'Tunai') {
    const parsedPaid = Number(paidAmountInput);
    if (paidAmountInput === '' || !Number.isFinite(parsedPaid) || parsedPaid < total) {
      return 'Uang bayar tunai tidak boleh kurang dari total tagihan.';
    }
  }
  return null;
}

/**
 * Derive stock, out-of-stock flag, and discounted price for a POS catalog card.
 */
export function getCatalogItemMeta(item, branchId, activeRates) {
  const stock = Number(item.stockByBranch?.[branchId] ?? 0);
  const isService = item.category === 'Jasa' || Boolean(item.isService);
  const outOfStock = !isService && stock <= 0;
  const itemDiscountRate =
    item.category === 'Suku Cadang'
      ? activeRates.partsPercent
      : isService
        ? activeRates.servicePercent
        : 0;
  const discountedPrice = item.price * (1 - itemDiscountRate / 100);
  return { stock, isService, outOfStock, itemDiscountRate, discountedPrice };
}
