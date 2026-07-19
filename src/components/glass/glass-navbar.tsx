"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X, ShoppingCart, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassButton } from "./glass-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { CurrencySwitcher } from "@/components/currency-provider";

export interface NavLink {
  label: string;
  href: string;
}

export interface GlassNavbarProps {
  links?: NavLink[];
  cartCount?: number;
  brand?: string;
}

/**
 * GlassNavbar — sticky blur navbar with scroll-based opacity change
 * and a responsive mobile menu.
 */
export function GlassNavbar({
  links = [
    { label: "Shop", href: "/shop" },
    { label: "New Arrivals", href: "/shop?sort=new" },
    { label: "Best Sellers", href: "/shop?sort=best" },
    { label: "Track Order", href: "/track" },
  ],
  cartCount = 0,
  brand = "OmniRetail",
}: GlassNavbarProps) {
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-300",
        scrolled ? "glass-2 shadow-glass" : "bg-transparent"
      )}
    >
      <nav className="container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-glow-sm">
            <Sparkles className="size-5" />
          </span>
          <span className="text-lg">{brand}</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-sm text-foreground/80 transition hover:bg-white/10 hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <CurrencySwitcher />
          <ThemeToggle />
          <Link href="/cart" className="relative">
            <GlassButton variant="ghost" size="icon" aria-label="Cart">
              <ShoppingCart />
            </GlassButton>
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {cartCount}
              </span>
            )}
          </Link>
          <Link href="/account" className="hidden sm:block">
            <GlassButton variant="secondary" size="sm">
              Account
            </GlassButton>
          </Link>
          <button
            className="grid size-11 place-items-center rounded-xl text-foreground md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="glass-2 border-t border-white/10 md:hidden">
          <div className="container flex flex-col gap-1 py-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm text-foreground/90 transition hover:bg-white/10"
              >
                {l.label}
              </Link>
            ))}
            <Link href="/account" onClick={() => setOpen(false)}>
              <GlassButton variant="secondary" className="mt-2 w-full">
                Account
              </GlassButton>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
