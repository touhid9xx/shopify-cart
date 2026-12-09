"use client";

import Link from "next/link";
import { Flame, ImageOff } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeaturedSales } from "@/hooks/use-sales";
import { formatMoney } from "@/lib/formatters";
import { resolveImageUrl } from "@/lib/utils";

interface Props {
  limit?: number;
  className?: string;
}

/**
 * Random discounted products across active sales.
 * Used on the landing page and the products page.
 */
export function SaleRail({ limit = 10, className }: Props) {
  const { data, isLoading } = useFeaturedSales(limit);
  const reduce = useReducedMotion();

  if (!isLoading && (!data || data.length === 0)) return null;

  return (
    <section className={className}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow-sm">
            <Flame className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Hot deals</h2>
            <p className="text-xs text-muted-foreground">
              Limited-time discounts across the catalog
            </p>
          </div>
        </div>
        <Link
          href="/products"
          className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View all →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {isLoading
          ? Array.from({ length: Math.min(limit, 10) }).map((_, i) => (
              <Skeleton key={i} className="h-56 w-full rounded-xl" />
            ))
          : data?.map((item, i) => {
              const imageUrl = resolveImageUrl(item.image_url);
              return (
                <motion.div
                  key={item.product_id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{
                    duration: 0.45,
                    delay: Math.min(i * 0.04, 0.3),
                  }}
                  whileHover={reduce ? undefined : { y: -4 }}
                >
                  <Link
                    href={`/products/${item.product_id}`}
                    className="group block overflow-hidden rounded-xl border border-border/60 bg-card/70 backdrop-blur-sm transition-shadow duration-300 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.35)]"
                  >
                    <div className="img-sheen relative aspect-square overflow-hidden bg-muted">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <ImageOff className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                      <Badge className="absolute left-2 top-2 z-10 border-0 bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-md">
                        -{item.discount_percent}%
                      </Badge>
                    </div>
                    <div className="space-y-1 p-3">
                      <p className="line-clamp-1 text-sm font-medium">
                        {item.name}
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold">
                          {formatMoney(item.sale_price)}
                        </span>
                        <span className="text-xs text-muted-foreground line-through">
                          {formatMoney(item.price)}
                        </span>
                      </div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {item.sale_name}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
      </div>
    </section>
  );
}
