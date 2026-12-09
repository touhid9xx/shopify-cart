"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { adminAnalyticsApi } from "@/lib/api/admin-analytics";
import { computeTopProducts } from "@/lib/analytics-utils";
import type {
  AnalyticsGranularity,
  ListDailySalesParams,
} from "@/lib/api-types";

// ══════════════════════════════════════════════════════════════
// Query keys
// ══════════════════════════════════════════════════════════════
export const analyticsKeys = {
  all: ["admin", "analytics"] as const,
  sales: (params: ListDailySalesParams) =>
    [...analyticsKeys.all, "sales", params] as const,
  timeseries: (params: { days: number; granularity: AnalyticsGranularity }) =>
    [...analyticsKeys.all, "timeseries", params] as const,
  alerts: (page: number) => [...analyticsKeys.all, "alerts", page] as const,
};

// ══════════════════════════════════════════════════════════════
// Queries
// ══════════════════════════════════════════════════════════════
export function useDailySales(params: ListDailySalesParams = {}) {
  return useQuery({
    queryKey: analyticsKeys.sales(params),
    queryFn: () => adminAnalyticsApi.listSales(params),
    staleTime: 60_000,
  });
}

export function useAnalyticsTimeSeries(params: {
  days: number;
  granularity: AnalyticsGranularity;
}) {
  return useQuery({
    queryKey: analyticsKeys.timeseries(params),
    queryFn: () => adminAnalyticsApi.getTimeSeries(params),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}

export function useAnalyticsAlerts(page = 1, size = 20) {
  return useQuery({
    queryKey: analyticsKeys.alerts(page),
    queryFn: () => adminAnalyticsApi.listAlerts({ page, size }),
    staleTime: 60_000,
  });
}

// ══════════════════════════════════════════════════════════════
// Derived: aggregated dashboard data
// ══════════════════════════════════════════════════════════════
export function useAnalyticsDashboard(params: ListDailySalesParams = {}) {
  const query = useDailySales(params);
  const topProducts = query.data ? computeTopProducts(query.data.items, 10) : [];

  return {
    ...query,
    topProducts,
  };
}

// ══════════════════════════════════════════════════════════════
// Mutations
// ══════════════════════════════════════════════════════════════
export function useResolveAnalyticsAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminAnalyticsApi.resolveAlert,
    onSuccess: () => {
      toast.success("Alert resolved");
      qc.invalidateQueries({ queryKey: analyticsKeys.all });
      // Also invalidate inventory alerts (same underlying data)
      qc.invalidateQueries({ queryKey: ["admin", "inventory"] });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to resolve alert";
      toast.error(message);
    },
  });
}
