export function isServiceCategory(categoryName, categories = []) {
  const matched = categories.find((c) => c.name === categoryName);
  if (matched && typeof matched.isService === 'boolean') {
    return matched.isService;
  }
  return String(categoryName || '')
    .toLowerCase()
    .includes('jasa');
}

export function getDefaultUnitForCategory(categoryName, categories = []) {
  return isServiceCategory(categoryName, categories) ? 'Layanan' : 'Pcs';
}
