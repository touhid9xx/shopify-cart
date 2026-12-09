"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CreditCard, Loader2, Lock, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useConfirmPayment, useCreatePaymentIntent } from "@/hooks/use-payments";
import { formatMoney } from "@/lib/formatters";
import { paymentSchema, type PaymentInput } from "@/lib/validators";
import type { Payment } from "@/lib/api-types";

interface Props {
  orderId: number;
  amount: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatCardNumber(value: string): string {
  return value
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
}

export function PaymentDialog({ orderId, amount, open, onOpenChange }: Props) {
  const createIntent = useCreatePaymentIntent();
  const confirm = useConfirmPayment(orderId);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const {
    control,
    handleSubmit,
    register,
    reset,
    formState: { errors },
  } = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      cardholder_name: "",
      card_number: "",
      expiry: "",
      cvc: "",
    },
  });

  const busy = createIntent.isPending || confirm.isPending;

  const onSubmit = handleSubmit(async (values) => {
    const [month, year] = values.expiry.split("/").map(Number);
    try {
      const intent = await createIntent.mutateAsync(orderId);
      const payment = await confirm.mutateAsync({
        paymentId: intent.payment.id,
        payload: {
          card_number: values.card_number.replace(/\s/g, ""),
          exp_month: month,
          exp_year: 2000 + year,
          cvc: values.cvc,
          cardholder_name: values.cardholder_name,
        },
      });
      if (payment.status === "succeeded") setReceipt(payment);
    } catch {
      // Errors are surfaced as toasts by the hooks.
    }
  });

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setReceipt(null);
      reset();
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Secure checkout
          </DialogTitle>
          <DialogDescription>
            Pay {formatMoney(amount)} for order #{orderId}. Demo gateway — no
            real money moves.
          </DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait" initial={false}>
          {receipt ? (
            <motion.div
              key="receipt"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4 py-6 text-center"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 18 }}
                className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
              >
                <Check className="h-8 w-8" />
              </motion.div>
              <div>
                <p className="text-lg font-semibold">Payment successful</p>
                <p className="text-sm text-muted-foreground">
                  Payment #{receipt.id} · {formatMoney(receipt.amount)}
                </p>
              </div>
              <Button className="w-full" onClick={() => handleOpenChange(false)}>
                Done
              </Button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              onSubmit={onSubmit}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="cardholder_name">Name on card</Label>
                <Input
                  id="cardholder_name"
                  placeholder="Jane Doe"
                  autoComplete="cc-name"
                  disabled={busy}
                  {...register("cardholder_name")}
                />
                {errors.cardholder_name && (
                  <p className="text-xs text-destructive">
                    {errors.cardholder_name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="card_number">Card number</Label>
                <div className="relative">
                  <Controller
                    name="card_number"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="card_number"
                        placeholder="4242 4242 4242 4242"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        className="pr-10 font-mono"
                        disabled={busy}
                        {...field}
                        onChange={(e) =>
                          field.onChange(formatCardNumber(e.target.value))
                        }
                      />
                    )}
                  />
                  <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
                {errors.card_number && (
                  <p className="text-xs text-destructive">
                    {errors.card_number.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="expiry">Expiry</Label>
                  <Controller
                    name="expiry"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="expiry"
                        placeholder="MM/YY"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        disabled={busy}
                        {...field}
                        onChange={(e) =>
                          field.onChange(formatExpiry(e.target.value))
                        }
                      />
                    )}
                  />
                  {errors.expiry && (
                    <p className="text-xs text-destructive">
                      {errors.expiry.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cvc">CVC</Label>
                  <Input
                    id="cvc"
                    placeholder="123"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    maxLength={4}
                    disabled={busy}
                    {...register("cvc")}
                  />
                  {errors.cvc && (
                    <p className="text-xs text-destructive">
                      {errors.cvc.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Test cards
                </p>
                <p className="mt-1 font-mono">4242 4242 4242 4242 · success</p>
                <p className="font-mono">4000 0000 0000 0002 · declined</p>
                <p className="mt-1">Any future expiry and CVC.</p>
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…
                  </>
                ) : (
                  <>Pay {formatMoney(amount)}</>
                )}
              </Button>

              <p className="text-center text-[11px] text-muted-foreground">
                Card details are validated and discarded — never stored.
              </p>
            </motion.form>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
