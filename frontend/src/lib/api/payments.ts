import { api } from "./client";
import type {
  Payment,
  PaymentConfirmPayload,
  PaymentIntentResponse,
} from "@/lib/api-types";

export const paymentsApi = {
  createIntent: (orderId: number) =>
    api.post<PaymentIntentResponse>("/payments/intents", { order_id: orderId }),

  listForOrder: (orderId: number) =>
    api.get<Payment[]>(`/payments/order/${orderId}`),

  confirm: (paymentId: number, payload: PaymentConfirmPayload) =>
    api.post<Payment>(`/payments/${paymentId}/confirm`, payload),

  refund: (paymentId: number) =>
    api.post<Payment>(`/payments/${paymentId}/refund`),
};
