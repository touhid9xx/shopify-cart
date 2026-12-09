"use client";

import Link from "next/link";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

import type { Product } from "@/lib/api-types";
import { formatMoney } from "@/lib/formatters";
import { resolveImageUrl } from "@/lib/utils";

interface Props {
  product: Product;
}

export function ProductCard({ product }: Props) {
  const imageUrl = resolveImageUrl(product.image_url);
  const reduce = useReducedMotion();

  const onSale =
    product.sale_price != null &&
    Number(product.sale_price) < Number(product.price);
  const discountPercent =
    product.discount_percent ??
    (onSale
      ? Math.round((1 - Number(product.sale_price) / Number(product.price)) * 100)
      : 0);

  return (
    <motion.div
      className="group h-full"
      whileHover={reduce ? undefined : { y: -6 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
    >
      <Link href={`/products/${product.id}`} className="block h-full">
        <Card className="relative h-full gap-3 overflow-hidden border-border/60 bg-card/70 pt-0 backdrop-blur-sm transition-[border-color,box-shadow] duration-500 group-hover:border-foreground/15 group-hover:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.35)]">
          {/* Image with zoom + sliding sheen */}
          <div className="img-sheen relative aspect-square overflow-hidden bg-muted">
            {onSale && (
              <span className="absolute left-2 top-2 z-10 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow-md">
                -{discountPercent}%
              </span>
            )}
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={product.name}
                className="h-full w-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.07]"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <ImageOff className="h-12 w-12 text-muted-foreground" />
              </div>
            )}

            {/* Quick-view overlay */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-full items-end justify-between bg-gradient-to-t from-black/60 via-black/15 to-transparent p-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
              <span className="text-xs font-medium tracking-wide text-white/90">
                Quick view
              </span>
              <span className="rounded-full bg-white/15 p-1.5 backdrop-blur-md">
                <ArrowUpRight className="h-3.5 w-3.5 text-white" />
              </span>
            </div>
          </div>

          <CardContent className="space-y-1">
            <p className="line-clamp-1 font-medium tracking-tight">{product.name}</p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {product.sku}
            </p>
          </CardContent>

          <CardFooter className="justify-between bg-transparent">
            <span className="flex items-baseline gap-2">
              <span className="text-base font-semibold tracking-tight">
                {formatMoney(onSale ? product.sale_price! : product.price)}
              </span>
              {onSale && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatMoney(product.price)}
                </span>
              )}
            </span>
            {!product.is_active ? (
              <Badge variant="secondary">Inactive</Badge>
            ) : (
              <span className="text-[11px] text-muted-foreground">In stock</span>
            )}
          </CardFooter>
        </Card>
      </Link>
    </motion.div>
  );
}
