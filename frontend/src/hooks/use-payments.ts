"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { paymentsApi } from "@/lib/api/payments";
import { HttpError } from "@/lib/api/client";
import { ordersKeys } from "@/hooks/use-orders";
import type { Payment, PaymentConfirmPayload } from "@/lib/api-types";

export const paymentsKeys = {
  all: ["payments"] as const,
  forOrder: (orderId: number) => ["payments", "order", orderId] as const,
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpError) {
    return err.payload?.detail ?? err.message;
  }
  return fallback;
}

export function useOrderPayments(orderId: number, enabled = true) {
  return useQuery({
    queryKey: paymentsKeys.forOrder(orderId),
    queryFn: () => paymentsApi.listForOrder(orderId),
    enabled: enabled && Number.isFinite(orderId) && orderId > 0,
  });
}

export function useCreatePaymentIntent() {
  return useMutation({
    mutationFn: (orderId: number) => paymentsApi.createIntent(orderId),
    onError: (err) =>
      toast.error(extractErrorMessage(err, "Could not start payment")),
  });
}

export function useConfirmPayment(orderId: number) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      paymentId,
      payload,
    }: {
      paymentId: number;
      payload: PaymentConfirmPayload;
    }) => paymentsApi.confirm(paymentId, payload),
    onSuccess: (payment: Payment) => {
      qc.invalidateQueries({ queryKey: paymentsKeys.forOrder(orderId) });
      qc.invalidateQueries({ queryKey: ordersKeys.detail(orderId) });
      qc.invalidateQueries({ queryKey: ordersKeys.all });

      if (payment.status === "succeeded") {
        toast.success("Payment successful", {
          description: `Payment #${payment.id} received.`,
        });
      } else {
        toast.error("Payment declined", {
          description: payment.failure_reason ?? "Please try another card.",
        });
      }
    },
    onError: (err) =>
      toast.error(extractErrorMessage(err, "Payment failed")),
  });
}
