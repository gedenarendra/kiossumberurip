import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDashboardAnalyticsApi } from '@/services/api/backendServices';
import {
  getInitialAnalyticsFilter,
  processAnalyticsData,
} from '@/services/transaction/analyticsService';

export function useAdminAnalytics() {
  const [initialFilter] = useState(getInitialAnalyticsFilter);
  const [filter, setFilter] = useState(initialFilter);
  const [tab, setTab] = useState('Penjualan');
  const [reloadCount, setReloadCount] = useState(0);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const requestKey = `${JSON.stringify(filter)}:${reloadCount}`;
  const [state, setState] = useState({ requestKey: '', data: null, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboardAnalyticsApi(filter, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ requestKey, data, error: '' });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState({ requestKey, data: null, error: err?.message || 'Gagal memuat analitik.' });
        }
      });
    return () => {
      controller.abort();
    };
  }, [filter, reloadCount, requestKey]);

  const loading = state.requestKey !== requestKey;

  const analytics = useMemo(() => processAnalyticsData(state.data), [state.data]);

  const visibleProducts = showAllProducts
    ? analytics?.produk || []
    : (analytics?.produk || []).slice(0, 5);

  const handleFilterChange = useCallback(
    (key) => (e) => setFilter((prev) => ({ ...prev, [key]: e.target.value })),
    [],
  );

  const resetFilter = useCallback(() => setFilter(initialFilter), [initialFilter]);
  const triggerReload = useCallback(() => setReloadCount((c) => c + 1), []);

  const hasActiveFilter =
    filter.from !== initialFilter.from ||
    filter.to !== initialFilter.to ||
    Boolean(filter.branch) ||
    Boolean(filter.category) ||
    Boolean(filter.type);

  return {
    filter,
    setFilter,
    tab,
    setTab,
    showAllProducts,
    setShowAllProducts,
    loading,
    data: state.data,
    error: state.error,
    analytics,
    visibleProducts,
    hasActiveFilter,
    handleFilterChange,
    resetFilter,
    triggerReload,
  };
}
