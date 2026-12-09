"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { FadeIn } from "@/components/motion/primitives";
import { ProductImage } from "@/components/products/product-image";

import { useProduct } from "@/hooks/use-products";
import { formatMoney } from "@/lib/formatters";
import { resolveImageUrl } from "@/lib/utils";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params.id);

  const { data: product, isLoading, isError } = useProduct(id);
  const imageUrl = resolveImageUrl(product?.image_url);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="mb-6 h-6 w-32" />
        <div className="grid gap-8 md:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <p className="text-lg font-medium">Product not found</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push("/products")}>
          Back to products
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <Button variant="ghost" onClick={() => router.back()} className="group mb-6">
        <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
        Back
      </Button>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <FadeIn>
          <ProductImage imageUrl={imageUrl} name={product.name} />
        </FadeIn>

        <FadeIn delay={0.08} className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              {product.name}
            </h1>
            <p className="mt-1 font-mono text-xs uppercase tracking-wider text-muted-foreground">
              {product.sku}
            </p>
          </div>

          {product.sale_price != null &&
          Number(product.sale_price) < Number(product.price) ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-3xl font-semibold tracking-tight">
                {formatMoney(product.sale_price)}
              </p>
              <p className="text-lg text-muted-foreground line-through">
                {formatMoney(product.price)}
              </p>
              <Badge className="border-0 bg-gradient-to-r from-rose-600 to-orange-500 text-white">
                -{product.discount_percent ?? 0}% off
              </Badge>
            </div>
          ) : (
            <p className="text-3xl font-semibold tracking-tight">
              {formatMoney(product.price)}
            </p>
          )}

          <div className="flex gap-2">
            {product.total_quantity > 0 ? (
              <Badge variant="secondary">{product.total_quantity} in stock</Badge>
            ) : (
              <Badge variant="destructive">Out of stock</Badge>
            )}
            {!product.is_active && <Badge variant="outline">Inactive</Badge>}
          </div>

          {product.description && (
            <>
              <Separator />
              <p className="whitespace-pre-line leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            </>
          )}

          <Separator />

          <AddToCartButton
            productId={product.id}
            maxQuantity={product.total_quantity}
          />
        </FadeIn>
      </div>
    </div>
  );
}
