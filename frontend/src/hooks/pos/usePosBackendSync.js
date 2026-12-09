import { useEffect, useRef, useState } from 'react';
import { calculateDiscountsApi, fetchProductsApi } from '@/services/api/backendServices';

export function usePosBackendSync({
  isMockMode,
  categoryFilter,
  search,
  cart,
  customerType,
  customerId,
}) {
  const [backendProductIds, setBackendProductIds] = useState(null);
  const [backendQuote, setBackendQuote] = useState(null);
  const prevSearchRef = useRef(search);

  const shouldFetchProducts = !isMockMode && !(categoryFilter === 'Semua' && !search.trim());
  const shouldFetchQuote = !isMockMode && cart.length > 0;

  useEffect(() => {
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    if (!shouldFetchProducts) {
      return undefined;
    }

    const controller = new AbortController();
    const runFetch = () => {
      fetchProductsApi({
        category: categoryFilter,
        search: search.trim() || undefined,
        limit: 500,
        signal: controller.signal,
      })
        .then((rows) => {
          if (controller.signal.aborted) return;
          setBackendProductIds(new Set(rows.map((r) => String(r.product_id || r.productId))));
        })
        .catch(() => {
          if (!controller.signal.aborted) setBackendProductIds(null);
        });
    };

    if (!searchChanged) {
      runFetch();
      return () => {
        controller.abort();
      };
    }

    const timer = setTimeout(runFetch, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [shouldFetchProducts, categoryFilter, search]);

  useEffect(() => {
    if (!shouldFetchQuote) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      calculateDiscountsApi({ customerType, customerId, items: cart, signal: controller.signal })
        .then((quote) => {
          if (!controller.signal.aborted) setBackendQuote(quote);
        })
        .catch(() => {
          if (!controller.signal.aborted) setBackendQuote(null);
        });
    }, 200);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [shouldFetchQuote, cart, customerType, customerId]);

  return {
    backendProductIds: shouldFetchProducts ? backendProductIds : null,
    backendQuote: shouldFetchQuote ? backendQuote : null,
  };
}
