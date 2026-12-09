"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  Minus,
  Package,
  Receipt,
  ShoppingCart,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtCurrency, fmtNumber } from "@/lib/analytics-utils";
import type { KpiTotals } from "@/lib/api-types";
import { cn } from "@/lib/utils";

interface Props {
  totals: KpiTotals | null;
  changePct: Record<string, number | null> | null;
  days: number;
  isLoading: boolean;
}

function Delta({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="h-3 w-3" />
        no baseline
      </span>
    );
  }

  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        up
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-red-500/10 text-red-600 dark:text-red-400",
      )}
    >
      {up ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function KpiCard({
  title,
  value,
  delta,
  icon,
  hint,
  isLoading,
}: {
  title: string;
  value: string;
  delta: number | null | undefined;
  icon: React.ReactNode;
  hint: string;
  isLoading: boolean;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/5 blur-2xl" />
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <p className="text-2xl font-bold tabular-nums">{value}</p>
            <div className="mt-2 flex items-center gap-2">
              <Delta value={delta} />
              <span className="text-[11px] text-muted-foreground">{hint}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function TimeSeriesKpis({ totals, changePct, days, isLoading }: Props) {
  const hint = `vs previous ${days}d`;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Revenue"
        value={totals ? fmtCurrency(Number(totals.revenue)) : "—"}
        delta={changePct?.revenue}
        hint={hint}
        icon={<DollarSign className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <KpiCard
        title="Orders"
        value={totals ? fmtNumber(totals.orders) : "—"}
        delta={changePct?.orders}
        hint={hint}
        icon={<ShoppingCart className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <KpiCard
        title="Units sold"
        value={totals ? fmtNumber(totals.units) : "—"}
        delta={changePct?.units}
        hint={hint}
        icon={<Package className="h-4 w-4" />}
        isLoading={isLoading}
      />
      <KpiCard
        title="Avg order value"
        value={totals ? fmtCurrency(Number(totals.avg_order_value)) : "—"}
        delta={changePct?.avg_order_value}
        hint={hint}
        icon={<Receipt className="h-4 w-4" />}
        isLoading={isLoading}
      />
    </div>
  );
}
