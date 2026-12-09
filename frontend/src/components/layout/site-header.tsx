"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";

import { SiteNav } from "./site-nav";
import { ThemeToggle } from "./theme-toggle";
import { CartButton } from "./cart-button";
import { UserMenu } from "./user-menu";

import { useAuth } from "@/lib/auth-context";

export function SiteHeader() {
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/55">
      <div className="container mx-auto flex h-16 items-center gap-4 px-4">
        {/* Brand */}
        <Link href="/" className="group flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-foreground to-foreground/60 text-background shadow-sm transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">
            <ShoppingBag className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Shopify Cart
          </span>
        </Link>

        {/* Center navigation — hidden on mobile */}
        <SiteNav
          isAuthenticated={isAuthenticated}
          isAdmin={isAdmin}
          className="hidden flex-1 justify-center md:flex"
        />

        {/* Right-side actions */}
        <div className="ml-auto flex items-center gap-1">
          <CartButton />
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>

      {/* Mobile navigation — horizontal scroll */}
      <div className="border-t md:hidden">
        <div className="container mx-auto overflow-x-auto px-4">
          <SiteNav
            isAuthenticated={isAuthenticated}
            isAdmin={isAdmin}
            className="flex min-w-max py-2"
          />
        </div>
      </div>
    </header>
  );
}
