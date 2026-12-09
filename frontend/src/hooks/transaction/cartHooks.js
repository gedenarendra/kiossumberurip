import { INITIAL_DISCOUNT_RULE } from '@/data/mockData';

/**
 * Filter active catalog items by category and search query for POS.
 */
export function filterPosItems(items, { search = '', category = 'Semua' }) {
  const searchQuery = search.trim().toLowerCase();
  return items.filter((item) => {
    if (!item.isActive) return false;
    if (
      category !== 'Semua' &&
      item.category !== category &&
      item.categoryName !== category
    ) {
      return false;
    }
    if (!searchQuery) return true;
    return (
      item.name.toLowerCase().includes(searchQuery) ||
      item.sku.toLowerCase().includes(searchQuery)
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

/**
 * Resolve active parts & service discount percentages for a customer type.
 */
export function getDiscountRatesForCustomer(
  customerType,
  discountRule = INITIAL_DISCOUNT_RULE
) {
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
export function calculateCartTotals(
  cartItems,
  customerType,
  discountRule = INITIAL_DISCOUNT_RULE
) {
  let subtotal = 0;
  let partsSubtotal = 0;
  let serviceSubtotal = 0;

  for (const entry of cartItems) {
    const lineSubtotal = entry.subtotal ?? entry.unitPrice * entry.qty;
    subtotal += lineSubtotal;
    if (entry.category === 'Jasa') {
      serviceSubtotal += lineSubtotal;
    } else {
      partsSubtotal += lineSubtotal;
    }
  }

  const { partsPercent, servicePercent } = getDiscountRatesForCustomer(
    customerType,
    discountRule
  );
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
