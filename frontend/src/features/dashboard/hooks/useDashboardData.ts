import { useCallback, useEffect, useState } from "react";
import { fetchDashboardSummary, fetchFilterMeta } from "../api/usageApi";
import type { DashboardFilterMeta, DashboardResponse } from "../types/dashboard.types";

export interface DashboardFilters {
  service: string;
  from: string;
  to: string;
}

export function useDashboardData() {
  const [meta, setMeta] = useState<DashboardFilterMeta | null>(null);
  const [filters, setFilters] = useState<DashboardFilters>({
    service: "all",
    from: "",
    to: "",
  });
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchFilterMeta(controller.signal)
      .then((loadedMeta) => {
        setMeta(loadedMeta);
        setFilters({
          service: "all",
          from: loadedMeta.minDate,
          to: loadedMeta.maxDate,
        });
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") {
          setError((err as Error).message);
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!filters.from || !filters.to) return;

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchDashboardSummary(filters, controller.signal)
      .then((summary) => {
        setData(summary);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") {
          setError((err as Error).message);
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [filters]);

  const setService = useCallback((service: string) => {
    setFilters((prev) => ({ ...prev, service }));
  }, []);

  const setDateRange = useCallback((from: string, to: string) => {
    setFilters((prev) => ({ ...prev, from, to }));
  }, []);

  const resetFilters = useCallback(() => {
    if (!meta) return;
    setFilters({
      service: "all",
      from: meta.minDate,
      to: meta.maxDate,
    });
  }, [meta]);

  return {
    meta,
    filters,
    data,
    loading,
    error,
    setService,
    setDateRange,
    resetFilters,
  };
}
