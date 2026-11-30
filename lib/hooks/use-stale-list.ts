"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetch list data without blanking the UI on refetch (filter/search/month changes).
 */
export function useStaleList<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const hasData = data !== null;
    if (hasData) setRefreshing(true);
    else setInitialLoading(true);
    setError(null);
    try {
      const next = await loader();
      if (mounted.current) setData(next);
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : "Failed to load");
      }
    } finally {
      if (mounted.current) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return { data, initialLoading, refreshing, error, reload: load, setData };
}