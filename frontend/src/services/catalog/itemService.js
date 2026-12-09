/**
 * Validate and normalize catalog item fields for both create and update flows.
 */
export function normalizeCatalogInput(
  items,
  { sku, name, category, unit, price, minStock },
  excludeId = null
) {
  const cleanSku = String(sku || '')
    .trim()
    .toUpperCase();
  const cleanName = String(name || '').trim();
  const parsedPrice = Number(price);
  const parsedMin = Number(minStock);

  if (!cleanSku || !cleanName) {
    throw new Error('SKU dan nama barang/jasa wajib diisi.');
  }
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    throw new Error('Harga harus lebih besar dari Rp0.');
  }
  if (items.some((i) => i.id !== excludeId && i.sku.toUpperCase() === cleanSku)) {
    throw new Error(`SKU ${cleanSku} sudah terdaftar.`);
  }

  return {
    sku: cleanSku,
    name: cleanName,
    category,
    unit: String(unit || '').trim() || (category === 'Jasa' ? 'Layanan' : 'Pcs'),
    price: Math.round(parsedPrice),
    minStock: category === 'Jasa' ? 0 : Math.max(0, Math.round(parsedMin || 0)),
  };
}

/**
 * Create a new catalog item and return { newItem, nextItems }.
 */
export function createCatalogItem(
  items,
  { sku, name, category, unit, price, minStock, initialStock }
) {
  const normalized = normalizeCatalogInput(items, {
    sku,
    name,
    category,
    unit,
    price,
    minStock: minStock ?? 5,
  });
  const defaultStock =
    category === 'Jasa' ? 999 : Math.max(0, Math.round(Number(initialStock) || 0));

  const newItem = {
    id: `itm-${Date.now()}`,
    ...normalized,
    isActive: true,
    stockByBranch: { 1: defaultStock, 2: defaultStock, 3: defaultStock },
  };

  return { newItem, nextItems: [newItem, ...items] };
}

/**
 * Update an existing catalog item and return nextItems.
 */
export function editCatalogItem(items, itemId, updates) {
  const current = items.find((item) => item.id === itemId);
  if (!current) return items;

  const isFullEdit = 'sku' in updates || 'name' in updates || 'price' in updates;
  const sanitized = isFullEdit
    ? normalizeCatalogInput(items, { ...current, ...updates }, itemId)
    : updates;

  return items.map((item) => (item.id === itemId ? { ...item, ...sanitized } : item));
}

export function isServiceCategory(categoryName, categories = []) {
  const matched = categories.find((c) => c.name === categoryName);
  if (matched && typeof matched.isService === 'boolean') {
    return matched.isService;
  }
  return String(categoryName || '').toLowerCase().includes('jasa');
}

export function getDefaultUnitForCategory(categoryName, categories = []) {
  return isServiceCategory(categoryName, categories) ? 'Layanan' : 'Pcs';
}
