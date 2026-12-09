"use client";

import { useState } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtCurrency, fmtNumber } from "@/lib/analytics-utils";
import type { AnalyticsTimeSeriesPoint } from "@/lib/api-types";
import { cn } from "@/lib/utils";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

type Metric = "revenue" | "orders" | "units" | "avg_order_value";

const METRICS: {
  key: Metric;
  label: string;
  color: string;
  fill: string;
  currency: boolean;
}[] = [
  {
    key: "revenue",
    label: "Revenue",
    color: "rgb(59, 130, 246)",
    fill: "rgba(59, 130, 246, 0.12)",
    currency: true,
  },
  {
    key: "orders",
    label: "Orders",
    color: "rgb(139, 92, 246)",
    fill: "rgba(139, 92, 246, 0.12)",
    currency: false,
  },
  {
    key: "units",
    label: "Units",
    color: "rgb(16, 185, 129)",
    fill: "rgba(16, 185, 129, 0.12)",
    currency: false,
  },
  {
    key: "avg_order_value",
    label: "AOV",
    color: "rgb(245, 158, 11)",
    fill: "rgba(245, 158, 11, 0.12)",
    currency: true,
  },
];

interface Props {
  points: AnalyticsTimeSeriesPoint[];
  granularity: string;
  isLoading: boolean;
}

export function TimeSeriesChart({ points, granularity, isLoading }: Props) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const cfg = METRICS.find((m) => m.key === metric) ?? METRICS[0];

  const data: ChartData<"line"> = {
    labels: points.map((p) => p.label),
    datasets: [
      {
        label: cfg.label,
        data: points.map((p) => Number(p[metric])),
        borderColor: cfg.color,
        backgroundColor: cfg.fill,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: points.length > 40 ? 0 : 2.5,
        pointHoverRadius: 5,
        pointBackgroundColor: cfg.color,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            `${cfg.label}: ${
              cfg.currency
                ? fmtCurrency(ctx.parsed.y ?? 0)
                : fmtNumber(ctx.parsed.y ?? 0)
            }`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (v) =>
            cfg.currency
              ? fmtCurrency(Number(v))
              : fmtNumber(Number(v)),
        },
        grid: { color: "rgba(127, 127, 127, 0.12)" },
      },
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 10 },
      },
    },
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="text-lg">KPI history</CardTitle>
          <CardDescription>
            Bucketed by {granularity} · hover for details.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border p-1">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetric(m.key)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                metric === m.key
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-80 w-full" />
        ) : points.length === 0 ? (
          <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
            No sales data available.
          </div>
        ) : (
          <div className="h-80">
            <Line data={data} options={options} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
