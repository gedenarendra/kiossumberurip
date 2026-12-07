/**
 * Create a new category after validating non-empty & unique name.
 */
export function createCategory(categories, { name, isService = false }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }
  if (categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`Kategori "${cleanName}" sudah terdaftar.`);
  }
  const newCategory = {
    id: `cat-${Date.now()}`,
    name: cleanName,
    isService: Boolean(isService),
    isActive: true,
  };
  return { newCategory, nextCategories: [...categories, newCategory] };
}

/**
 * Update an existing category (name, isService, or isActive).
 */
export function editCategory(categories, categoryId, updates) {
  const current = categories.find((c) => c.id === categoryId);
  if (!current) return categories;

  if ('name' in updates) {
    const cleanName = String(updates.name || '').trim();
    if (!cleanName) {
      throw new Error('Nama kategori wajib diisi.');
    }
    if (
      categories.some(
        (c) => c.id !== categoryId && c.name.toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      throw new Error(`Kategori "${cleanName}" sudah terdaftar.`);
    }
    updates = { ...updates, name: cleanName };
  }

  return categories.map((c) => (c.id === categoryId ? { ...c, ...updates } : c));
}

/**
 * Create a new branch and return { newBranch, nextBranches }.
 */
export function createBranch(branches, { name, address }) {
  const cleanName = String(name || '').trim();
  const cleanAddress = String(address || '').trim();
  if (!cleanName || !cleanAddress) {
    throw new Error('Nama cabang dan alamat wajib diisi.');
  }
  if (branches.some((b) => b.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`Cabang "${cleanName}" sudah terdaftar.`);
  }
  const nextId = branches.reduce((max, b) => Math.max(max, Number(b.id) || 0), 0) + 1;
  const newBranch = {
    id: nextId,
    name: cleanName,
    address: cleanAddress,
    isActive: true,
  };
  return { newBranch, nextBranches: [...branches, newBranch] };
}

/**
 * Update an existing branch (name, address, or isActive).
 */
export function editBranch(branches, branchId, updates) {
  const current = branches.find((b) => b.id === branchId);
  if (!current) return branches;

  if ('name' in updates || 'address' in updates) {
    const cleanName = String(updates.name ?? current.name).trim();
    const cleanAddress = String(updates.address ?? current.address).trim();
    if (!cleanName || !cleanAddress) {
      throw new Error('Nama cabang dan alamat wajib diisi.');
    }
    updates = { ...updates, name: cleanName, address: cleanAddress };
  }

  return branches.map((b) => (b.id === branchId ? { ...b, ...updates } : b));
}
