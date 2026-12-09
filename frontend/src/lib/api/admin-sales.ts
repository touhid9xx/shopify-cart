import { api } from "./client";
import type {
  RandomSaleItemsPayload,
  Sale,
  SaleCreatePayload,
  SaleItem,
  SaleItemCreatePayload,
  SaleUpdatePayload,
  SaleWithItems,
} from "@/lib/api-types";

export const adminSalesApi = {
  list: () => api.get<Sale[]>("/admin/sales"),

  get: (id: number) => api.get<SaleWithItems>(`/admin/sales/${id}`),

  create: (payload: SaleCreatePayload) =>
    api.post<Sale>("/admin/sales", payload),

  update: (id: number, payload: SaleUpdatePayload) =>
    api.patch<Sale>(`/admin/sales/${id}`, payload),

  remove: (id: number) => api.delete<void>(`/admin/sales/${id}`),

  addItem: (saleId: number, payload: SaleItemCreatePayload) =>
    api.post<SaleItem>(`/admin/sales/${saleId}/items`, payload),

  removeItem: (saleId: number, itemId: number) =>
    api.delete<void>(`/admin/sales/${saleId}/items/${itemId}`),

  addRandom: (saleId: number, payload: RandomSaleItemsPayload) =>
    api.post<SaleItem[]>(`/admin/sales/${saleId}/items/random`, payload),
};
