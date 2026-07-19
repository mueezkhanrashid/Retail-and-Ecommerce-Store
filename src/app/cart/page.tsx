"use client";

import Link from "next/link";
import { Minus, Plus, Trash2, ShoppingCart, ArrowRight, Package, Truck, ShieldCheck, RotateCcw } from "lucide-react";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { FreeShippingBar } from "@/components/storefront/free-shipping-bar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { EmptyState } from "@/components/ui/primitives";
import { useCart } from "@/hooks/use-cart";
import { useCurrency } from "@/components/currency-provider";
import { computeTotals, estimatedDelivery } from "@/lib/shipping";

export default function CartPage() {
  const cart = useCart();
  const { money } = useCurrency();
  const t = computeTotals(cart.total);

  return (
    <div className="storefront min-h-screen">
      <StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-8">
        <h1 className="mb-6 text-3xl font-bold tracking-tight rise-in">Shopping <span className="text-gradient">Cart</span></h1>
        {cart.cart.length === 0 ? (
          <GlassCard className="p-6"><EmptyState icon={<ShoppingCart />} title="Your cart is empty" description="Browse products and add items to your cart." action={<Link href="/shop"><GlassButton>Browse Shop</GlassButton></Link>} /></GlassCard>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-4">
              <FreeShippingBar subtotal={cart.total} />
              <div className="stagger space-y-3">
                {cart.cart.map((l) => (
                  <GlassCard key={l.productId} hover className="flex items-center gap-4 p-4">
                    {l.image ? <img src={l.image} alt="" className="size-20 rounded-xl object-cover ring-1 ring-white/10" /> : <div className="grid size-20 place-items-center rounded-xl bg-white/10"><Package className="size-7 text-muted-foreground" /></div>}
                    <div className="min-w-0 flex-1">
                      <Link href={`/shop/${l.slug}`} className="font-medium transition-colors hover:text-primary">{l.name}</Link>
                      <p className="text-sm font-semibold text-gradient">{money(l.unitPrice)}</p>
                    </div>
                    <div className="glass-2 flex items-center rounded-xl">
                      <button onClick={() => cart.setQty(l.productId, l.quantity - 1)} aria-label="Decrease quantity" className="press grid size-9 place-items-center hover:text-primary"><Minus className="size-3.5" /></button>
                      <span className="w-8 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                      <button onClick={() => cart.setQty(l.productId, l.quantity + 1)} aria-label="Increase quantity" className="press grid size-9 place-items-center hover:text-primary"><Plus className="size-3.5" /></button>
                    </div>
                    <span className="hidden w-24 text-right font-semibold tabular-nums sm:block">{money(l.unitPrice * l.quantity)}</span>
                    <button onClick={() => cart.remove(l.productId)} aria-label="Remove item" className="press text-muted-foreground transition hover:text-destructive"><Trash2 className="size-4" /></button>
                  </GlassCard>
                ))}
              </div>
              <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
                <ArrowRight className="size-4 rotate-180" /> Continue shopping
              </Link>
            </div>

            <GlassCard level={3} className="h-fit p-6">
              <h2 className="mb-4 text-lg font-semibold">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{money(t.subtotal)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Tax (17%)</span><span className="tabular-nums">{money(t.tax)}</span></div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Shipping</span>
                  {t.freeShipping ? <span className="font-medium text-success">FREE</span> : <span className="tabular-nums">{money(t.shipping)}</span>}
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-base font-bold"><span>Total</span><span className="text-gradient text-lg tabular-nums">{money(t.grand)}</span></div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-muted-foreground">
                <Truck className="size-3.5 text-primary" /> Estimated delivery: <span className="font-medium text-foreground">{estimatedDelivery()}</span>
              </div>

              <Link href="/checkout"><GlassButton size="lg" className="mt-4 w-full">Checkout <ArrowRight className="size-4" /></GlassButton></Link>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5 text-success" /> Secure</span>
                <span className="inline-flex items-center gap-1"><Truck className="size-3.5 text-primary" /> Nationwide</span>
                <span className="inline-flex items-center gap-1"><RotateCcw className="size-3.5 text-primary" /> 7-day returns</span>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
}
