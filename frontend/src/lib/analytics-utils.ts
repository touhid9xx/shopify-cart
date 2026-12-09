import type { DailySalesRead, TopProduct } from "@/lib/api-types";

// ══════════════════════════════════════════════════════════════
// Top products (group by product_id)
// ══════════════════════════════════════════════════════════════
export function computeTopProducts(
  rows: DailySalesRead[],
  limit = 10,
): TopProduct[] {
  const byProduct = new Map<number, TopProduct>();

  for (const row of rows) {
    const existing = byProduct.get(row.product_id);
    if (existing) {
      existing.revenue += Number(row.revenue);
      existing.quantity += row.quantity;
      existing.orders += row.order_count;
    } else {
      byProduct.set(row.product_id, {
        product_id: row.product_id,
        revenue: Number(row.revenue),
        quantity: row.quantity,
        orders: row.order_count,
      });
    }
  }

  return Array.from(byProduct.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

// ══════════════════════════════════════════════════════════════
// Formatters
// ══════════════════════════════════════════════════════════════
export function fmtCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function fmtNumber(n: number): string {
  return new Intl.NumberFormat().format(n);
}

export function fmtDate(iso: string): string {
  // ISO date "2026-10-05" → "Oct 5"
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
