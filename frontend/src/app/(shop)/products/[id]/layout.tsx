import type { Metadata } from "next";
import type { ReactNode } from "react";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

interface ProductSeo {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  price: string;
  image_url: string | null;
  category?: { name: string } | null;
  total_quantity?: number;
}

function backendBases(): string[] {
  const bases = [
    process.env.BACKEND_INTERNAL_URL,
    process.env.NEXT_PUBLIC_BACKEND_URL,
    "http://localhost:8000",
  ].filter((b): b is string => Boolean(b));
  return [...new Set(bases)];
}

async function getProduct(id: number): Promise<ProductSeo | null> {
  if (!Number.isFinite(id) || id <= 0) return null;

  for (const base of backendBases()) {
    try {
      const res = await fetch(`${base}/api/v1/products/${id}`, {
        next: { revalidate: 60 },
      });
      if (res.ok) return (await res.json()) as ProductSeo;
    } catch {
      // try the next base URL
    }
  }
  return null;
}

function absoluteImageUrl(path: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const backend =
    process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";
  return `${backend}${path.startsWith("/") ? path : `/${path}`}`;
}

function productJsonLd(product: ProductSeo): Record<string, unknown> {
  const image = absoluteImageUrl(product.image_url);
  const inStock = (product.total_quantity ?? 0) > 0;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description ?? undefined,
    image: image ? [image] : undefined,
    category: product.category?.name ?? undefined,
    url: `${SITE_URL}/products/${product.id}`,
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "USD",
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: `${SITE_URL}/products/${product.id}`,
    },
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(Number(id));

  if (!product) {
    return { title: "Product", robots: { index: false, follow: false } };
  }

  const description =
    product.description?.slice(0, 160) ??
    `${product.name} (${product.sku}) — available at Shopify Cart.`;
  const ogImage = absoluteImageUrl(product.image_url);

  return {
    // `absolute` because the root title template doesn't cascade into
    // nested layouts.
    title: { absolute: `${product.name} · Shopify Cart` },
    description,
    alternates: { canonical: `/products/${product.id}` },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      url: `/products/${product.id}`,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProduct(Number(id));

  return (
    <>
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd(product)),
          }}
        />
      )}
      {children}
    </>
  );
}
