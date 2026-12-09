"use client";

import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/hooks/use-cart";
import { useCartDrawer } from "@/lib/cart-drawer-context";

export function CartButton() {
  const { isAuthenticated } = useAuth();
  const { data: cart } = useCart(isAuthenticated);
  const { open: openCartDrawer } = useCartDrawer();

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative"
      aria-label="Open cart"
      onClick={openCartDrawer}
    >
      <ShoppingBag className="h-5 w-5" />
      <AnimatePresence>
        {cart && cart.item_count > 0 && (
          <motion.span
            key={cart.item_count}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 25 }}
            className="absolute -right-1 -top-1"
          >
            <Badge
              variant="destructive"
              className="h-5 min-w-5 justify-center rounded-full px-1 text-xs"
            >
              {cart.item_count}
            </Badge>
          </motion.span>
        )}
      </AnimatePresence>
    </Button>
  );
}
