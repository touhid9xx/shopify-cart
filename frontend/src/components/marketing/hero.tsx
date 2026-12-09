"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export function Hero() {
  const reduce = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-b">
      {/* Aurora + dot grid backdrop */}
      <div className="hero-glow pointer-events-none absolute inset-0" />
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />

      {/* Floating glow orbs */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-8 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{ background: "var(--glow-1)" }}
        animate={reduce ? undefined : { y: [0, 26, 0], x: [0, 14, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -right-20 top-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
        style={{ background: "var(--glow-2)" }}
        animate={reduce ? undefined : { y: [0, -22, 0], x: [0, -12, 0] }}
        transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        className="container relative mx-auto max-w-4xl px-4 py-20 text-center md:py-28"
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.1 } } }}
      >
        <motion.div variants={item} className="mb-6 inline-flex">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-4 py-1.5 text-sm backdrop-blur-xl">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>Powered by ML auto-categorization</span>
          </span>
        </motion.div>

        <motion.h1
          variants={item}
          className="text-4xl font-bold tracking-tight md:text-6xl"
        >
          <span className="block">Shop Smarter.</span>
          <span className="text-gradient mt-1 block">Sell Faster.</span>
        </motion.h1>

        <motion.p
          variants={item}
          className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl"
        >
          Shopping cart with ML-powered product auto-categorization. Upload a
          photo, get category suggestions in seconds.
        </motion.p>

        <motion.div
          variants={item}
          className="mt-10 flex flex-col justify-center gap-3 sm:flex-row"
        >
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link
              href="/products"
              className={cn(
                buttonVariants({ size: "lg" }),
                "group gap-2 shadow-lg shadow-primary/10",
              )}
            >
              Browse Products
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </motion.div>

          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "backdrop-blur",
              )}
            >
              Sign In
            </Link>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
