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
