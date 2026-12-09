"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { adminSalesApi } from "@/lib/api/admin-sales";
import { salesApi } from "@/lib/api/sales";
import { HttpError } from "@/lib/api/client";
import type {
  RandomSaleItemsPayload,
  SaleCreatePayload,
  SaleItemCreatePayload,
  SaleUpdatePayload,
} from "@/lib/api-types";

export const salesKeys = {
  all: ["sales"] as const,
  featured: (limit: number) => [...salesKeys.all, "featured", limit] as const,
  adminAll: ["admin", "sales"] as const,
  adminDetail: (id: number) => [...salesKeys.adminAll, "detail", id] as const,
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpError) return err.payload?.detail ?? err.message;
  return fallback;
}

// ══════════════════════════════════════════════════════════════
// Storefront
// ══════════════════════════════════════════════════════════════
export function useFeaturedSales(limit = 10) {
  return useQuery({
    queryKey: salesKeys.featured(limit),
    queryFn: () => salesApi.featured(limit),
    staleTime: 30_000,
  });
}

// ══════════════════════════════════════════════════════════════
// Admin queries
// ══════════════════════════════════════════════════════════════
export function useAdminSales() {
  return useQuery({
    queryKey: salesKeys.adminAll,
    queryFn: adminSalesApi.list,
    staleTime: 30_000,
  });
}

export function useAdminSale(id: number | null) {
  return useQuery({
    queryKey: salesKeys.adminDetail(id ?? 0),
    queryFn: () => adminSalesApi.get(id as number),
    enabled: id !== null,
    staleTime: 15_000,
  });
}

// ══════════════════════════════════════════════════════════════
// Admin mutations
// ══════════════════════════════════════════════════════════════
function useInvalidateSales() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: salesKeys.adminAll });
    qc.invalidateQueries({ queryKey: salesKeys.all });
  };
}

export function useCreateSale() {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (payload: SaleCreatePayload) => adminSalesApi.create(payload),
    onSuccess: () => {
      toast.success("Sale created");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, "Could not create sale")),
  });
}

export function useUpdateSale(saleId: number) {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (payload: SaleUpdatePayload) =>
      adminSalesApi.update(saleId, payload),
    onSuccess: () => {
      toast.success("Sale updated");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, "Could not update sale")),
  });
}

export function useDeleteSale() {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (saleId: number) => adminSalesApi.remove(saleId),
    onSuccess: () => {
      toast.success("Sale deleted");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, "Could not delete sale")),
  });
}

export function useAddSaleItem(saleId: number) {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (payload: SaleItemCreatePayload) =>
      adminSalesApi.addItem(saleId, payload),
    onSuccess: () => {
      toast.success("Product added to sale");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, "Could not add product")),
  });
}

export function useRemoveSaleItem(saleId: number) {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (itemId: number) => adminSalesApi.removeItem(saleId, itemId),
    onSuccess: () => {
      toast.success("Product removed from sale");
      invalidate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, "Could not remove product")),
  });
}

export function useAddRandomSaleItems(saleId: number) {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (payload: RandomSaleItemsPayload) =>
      adminSalesApi.addRandom(saleId, payload),
    onSuccess: (items) => {
      toast.success(`${items.length} random product(s) added`);
      invalidate();
    },
    onError: (err) =>
      toast.error(extractErrorMessage(err, "Could not add random products")),
  });
}
