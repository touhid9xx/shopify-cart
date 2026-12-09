import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

interface ProductLite {
  id: number;
}

// Generate at request time so newly added products appear without a rebuild.
export const dynamic = "force-dynamic";

function backendBases(): string[] {
  const bases = [
    process.env.BACKEND_INTERNAL_URL,
    process.env.NEXT_PUBLIC_BACKEND_URL,
    "http://localhost:8000",
  ].filter((b): b is string => Boolean(b));
  return [...new Set(bases)];
}

async function fetchProductIds(): Promise<number[]> {
  for (const base of backendBases()) {
    try {
      const res = await fetch(
        `${base}/api/v1/products?size=100&active_only=true`,
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { items?: ProductLite[] };
      return (data.items ?? []).map((p) => p.id);
    } catch {
      // try the next base URL
    }
  }
  return [];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const productIds = await fetchProductIds();
  const now = new Date();

  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/products`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...productIds.map((id) => ({
      url: `${SITE_URL}/products/${id}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
