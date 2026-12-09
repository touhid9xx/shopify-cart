"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Minus, Plus, ShoppingBag } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/hooks/use-cart";
import { useAuth } from "@/lib/auth-context";
import { useCartDrawer } from "@/lib/cart-drawer-context";

interface Props {
  productId: number;
  maxQuantity: number;
}

export function AddToCartButton({ productId, maxQuantity }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const addToCart = useAddToCart();
  const { open: openCartDrawer } = useCartDrawer();
  const reduce = useReducedMotion();

  if (maxQuantity <= 0) {
    return (
      <Button disabled size="lg" className="w-full">
        Out of stock
      </Button>
    );
  }

  const handleAdd = () => {
    if (!isAuthenticated) {
      router.push(`/login?next=/products/${productId}`);
      return;
    }
    addToCart.mutate(
      { product_id: productId, quantity },
      {
        onSuccess: () => {
          openCartDrawer();
          setQuantity(1);
          setJustAdded(true);
          window.setTimeout(() => setJustAdded(false), 1600);
        },
      },
    );
  };

  const state = justAdded ? "added" : addToCart.isPending ? "pending" : "idle";

  return (
    <motion.div
      className="space-y-3"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 }}
    >
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          disabled={quantity <= 1}
        >
          <Minus className="h-4 w-4" />
        </Button>

        <div className="w-12 overflow-hidden text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={quantity}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="block font-medium tabular-nums"
            >
              {quantity}
            </motion.span>
          </AnimatePresence>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
          disabled={quantity >= maxQuantity}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <motion.div whileTap={reduce ? undefined : { scale: 0.97 }}>
        <Button
          size="lg"
          className="w-full overflow-hidden"
          onClick={handleAdd}
          disabled={addToCart.isPending || justAdded}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={state}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="flex items-center justify-center"
            >
              {state === "added" ? (
                <>
                  <Check className="mr-2 h-5 w-5" /> Added to cart
                </>
              ) : state === "pending" ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Adding...
                </>
              ) : (
                <>
                  <ShoppingBag className="mr-2 h-5 w-5" /> Add to cart
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </motion.div>
    </motion.div>
  );
}
