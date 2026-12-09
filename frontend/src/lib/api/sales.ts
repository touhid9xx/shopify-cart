import { api } from "./client";
import type { FeaturedSaleItem, Sale } from "@/lib/api-types";

export const salesApi = {
  /** Currently active campaigns. */
  list: () => api.get<Sale[]>("/sales"),

  /** Random discounted products, used for storefront advertising. */
  featured: (limit = 10) =>
    api.get<FeaturedSaleItem[]>(`/sales/featured?limit=${limit}`),
};
