import { useCallback, useState } from 'react';

/**
 * Reusable client-side pagination state and slicing helper.
 */
export function usePagination(items, itemsPerPage = 7) {
  const [page, setPage] = useState(1);

  const totalItems = Array.isArray(items) ? items.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = Array.isArray(items)
    ? items.slice(startIndex, startIndex + itemsPerPage)
    : [];

  const resetPage = useCallback(() => setPage(1), []);

  return {
    currentPage,
    totalPages,
    setPage,
    resetPage,
    paginatedItems,
  };
}
