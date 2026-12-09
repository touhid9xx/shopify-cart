import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShoppingBag, Sparkles, Zap } from "lucide-react";

import { Hero } from "@/components/marketing/hero";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion/primitives";
import { ProductGrid } from "@/components/products/product-grid";
import { SaleRail } from "@/components/products/sale-rail";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Page, Product } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  title: "Shop Smarter. Sell Faster.",
  description:
    "Shopping cart with ML-powered product auto-categorization. Upload a photo, get category suggestions in seconds.",
  alternates: { canonical: "/" },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Shopify Cart",
  url: SITE_URL,
  description:
    "E-commerce storefront with ML-powered product auto-categorization and human-in-the-loop review.",
};

// ──────────────────────────────────────────────────────────────
// Data fetch — server-side
// ──────────────────────────────────────────────────────────────
async function getFeaturedProducts(): Promise<Product[]> {
  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

  try {
    const res = await fetch(
      `${backendUrl}/api/v1/products?size=8&active_only=true`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as Page<Product>;
    return data.items ?? [];
  } catch {
    return [];
  }
}

// ──────────────────────────────────────────────────────────────
// Page
// ──────────────────────────────────────────────────────────────
export default async function LandingPage() {
  const products = await getFeaturedProducts();

  return (
    <>
      <Hero />

      {/* ── HOT DEALS (random sale items) ── */}
      <div className="border-b">
        <SaleRail className="container mx-auto px-4 py-12" />
      </div>

      {/* ── FEATURES ── */}
      <section className="border-b py-16">
        <div className="container mx-auto px-4">
          <Stagger className="grid gap-6 md:grid-cols-3">
            <StaggerItem>
              <Feature
                icon={<Zap className="h-6 w-6" />}
                title="ML Auto-categorize"
                description="Upload a photo, get category suggestions automatically."
              />
            </StaggerItem>
            <StaggerItem>
              <Feature
                icon={<ShoppingBag className="h-6 w-6" />}
                title="Fast Checkout"
                description="Atomic transactions, real-time stock validation."
              />
            </StaggerItem>
            <StaggerItem>
              <Feature
                icon={<Sparkles className="h-6 w-6" />}
                title="Admin Analytics"
                description="Daily sales, low-stock alerts, and reorder suggestions."
              />
            </StaggerItem>
          </Stagger>
        </div>
      </section>

      {/* ── FEATURED PRODUCTS ── */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <FadeIn className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                Featured products
              </h2>
              <p className="mt-2 text-muted-foreground">
                A glimpse of what&apos;s in our catalog
              </p>
            </div>
            <Link
              href="/products"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "group hidden sm:inline-flex",
              )}
            >
              View all
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </FadeIn>

          {products.length === 0 ? (
            <div className="rounded-lg border border-dashed p-12 text-center">
              <p className="text-muted-foreground">
                No products yet. Check back soon!
              </p>
            </div>
          ) : (
            <>
              <ProductGrid products={products} />
              <div className="mt-8 text-center sm:hidden">
                <Link
                  href="/products"
                  className={cn(buttonVariants({ variant: "ghost" }))}
                >
                  View all products
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
    </>
  );
}

// ──────────────────────────────────────────────────────────────
// Helper — Feature card
// ──────────────────────────────────────────────────────────────
function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Card className="group h-full transition-colors hover:border-foreground/15">
      <CardHeader>
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
          {icon}
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent />
    </Card>
  );
}
