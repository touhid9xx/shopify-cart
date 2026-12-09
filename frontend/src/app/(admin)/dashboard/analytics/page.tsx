"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { RecentAlertsCard } from "@/components/admin/recent-alerts-card";
import { TimeSeriesChart } from "@/components/admin/timeseries-chart";
import { TimeSeriesKpis } from "@/components/admin/timeseries-kpis";
import { TopProductsChart } from "@/components/admin/top-products-chart";
import {
  analyticsKeys,
  useAnalyticsDashboard,
  useAnalyticsTimeSeries,
} from "@/hooks/use-admin-analytics";
import type { AnalyticsGranularity } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const RANGES = [7, 30, 90] as const;

const GRANULARITIES: { key: AnalyticsGranularity; label: string }[] = [
  { key: "day", label: "Daily" },
  { key: "week", label: "Weekly" },
  { key: "month", label: "Monthly" },
];

export default function AnalyticsPage() {
  const qc = useQueryClient();
  const [days, setDays] = useState<number>(30);
  const [granularity, setGranularity] = useState<AnalyticsGranularity>("day");

  const { topProducts, isLoading } = useAnalyticsDashboard({ size: 100 });
  const timeSeries = useAnalyticsTimeSeries({ days, granularity });

  const handleRefresh = () => {
    qc.invalidateQueries({ queryKey: analyticsKeys.all });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Sales performance across products and time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Range */}
          <div className="flex rounded-lg border p-1">
            {RANGES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  days === d
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {d}d
              </button>
            ))}
          </div>

          {/* Granularity */}
          <div className="flex rounded-lg border p-1">
            {GRANULARITIES.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setGranularity(g.key)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  granularity === g.key
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {g.label}
              </button>
            ))}
          </div>

          <Button variant="outline" onClick={handleRefresh}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPIs with period-over-period deltas */}
      <TimeSeriesKpis
        totals={timeSeries.data?.totals ?? null}
        changePct={timeSeries.data?.change_pct ?? null}
        days={days}
        isLoading={timeSeries.isLoading}
      />

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <TimeSeriesChart
          points={timeSeries.data?.points ?? []}
          granularity={granularity}
          isLoading={timeSeries.isLoading}
        />
        <TopProductsChart products={topProducts} isLoading={isLoading} />
      </div>

      {/* Alerts */}
      <RecentAlertsCard />
    </div>
  );
}
