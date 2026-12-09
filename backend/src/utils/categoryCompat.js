'use strict';

/** Nama kategori jasa di database / seed DS. */
const SERVICE_CATEGORY_DB = 'Jasa servis';

/** Label kategori untuk UI & query POS (selaras mock FE). */
const FE_PARTS_CATEGORY = 'Suku Cadang';
const FE_SERVICE_CATEGORY = 'Jasa';

const ALL_CATEGORY_TOKENS = new Set(['', 'semua', 'all']);

/**
 * Normalisasi nilai query ?category= (kosong / Semua = tanpa filter kategori).
 */
function normalizeCategoryQuery(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || ALL_CATEGORY_TOKENS.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

/**
 * Terjemahkan parameter API ke filter SQL `products.category_name`.
 * @returns {{ type: 'none'|'eq'|'neq', value?: string }}
 */
function resolveProductsCategoryFilter(
  categoryQuery,
  { includeServices = false } = {}
) {
  const category = normalizeCategoryQuery(categoryQuery);

  if (!category) {
    if (includeServices) return { type: 'none' };
    return { type: 'neq', value: SERVICE_CATEGORY_DB };
  }

  if (category === FE_SERVICE_CATEGORY) {
    return { type: 'eq', value: SERVICE_CATEGORY_DB };
  }

  if (category === FE_PARTS_CATEGORY) {
    return { type: 'neq', value: SERVICE_CATEGORY_DB };
  }

  return { type: 'eq', value: category };
}

function applyCategoryFilterToClauses(filter, clauses, params) {
  if (filter.type === 'none') return;

  params.push(filter.value);
  if (filter.type === 'eq') {
    clauses.push(`p.category_name = $${params.length}`);
    return;
  }

  if (filter.type === 'neq') {
    clauses.push(`p.category_name <> $${params.length}`);
  }
}

/** Kategori tampilan untuk respons katalog (2 bucket POS). */
function toFeDisplayCategory(categoryName) {
  if (categoryName === SERVICE_CATEGORY_DB) return FE_SERVICE_CATEGORY;
  return FE_PARTS_CATEGORY;
}

function isServiceCategoryName(categoryName) {
  return categoryName === SERVICE_CATEGORY_DB;
}

module.exports = {
  SERVICE_CATEGORY_DB,
  FE_PARTS_CATEGORY,
  FE_SERVICE_CATEGORY,
  normalizeCategoryQuery,
  resolveProductsCategoryFilter,
  applyCategoryFilterToClauses,
  toFeDisplayCategory,
  isServiceCategoryName,
};
