"use client";

import * as React from "react";
import Link from "next/link";
import { X, ShoppingCart, Minus, Plus, Trash2, ArrowRight, Package, PartyPopper } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useCurrency } from "@/components/currency-provider";
import { GlassButton } from "@/components/glass/glass-button";
import { computeTotals } from "@/lib/shipping";
import { cn } from "@/lib/utils";

/** Open the cart drawer from anywhere: `window.dispatchEvent(new Event("open-cart"))`. */
export function openCartDrawer() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("open-cart"));
}

export function CartDrawer() {
  const [open, setOpen] = React.useState(false);
  const cart = useCart();
  const { money } = useCurrency();
  const t = computeTotals(cart.total);

  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("open-cart", onOpen);
    return () => window.removeEventListener("open-cart", onOpen);
  }, []);

  // Lock body scroll while open.
  React.useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Close on Escape.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {/* Overlay */}
      <div
        className={cn("fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />
      {/* Panel */}
      <aside
        className={cn(
          "fixed right-0 top-0 z-[71] flex h-full w-full max-w-md flex-col glass-3 shadow-glass transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full"
        )}
        role="dialog" aria-modal="true" aria-label="Shopping cart"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ShoppingCart className="size-5 text-primary" /> Your Cart
            {cart.count > 0 && <span className="rounded-full bg-primary/20 px-2 py-0.5 text-xs font-medium text-primary">{cart.count}</span>}
          </h2>
          <button onClick={() => setOpen(false)} aria-label="Close cart" className="press grid size-9 place-items-center rounded-lg hover:bg-white/10">
            <X className="size-5" />
          </button>
        </div>

        {cart.cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="grid size-16 place-items-center rounded-2xl bg-white/5"><ShoppingCart className="size-8 text-muted-foreground" /></span>
            <div>
              <p className="font-medium">Your cart is empty</p>
              <p className="text-sm text-muted-foreground">Add products to see them here.</p>
            </div>
            <Link href="/shop" onClick={() => setOpen(false)}><GlassButton>Browse products</GlassButton></Link>
          </div>
        ) : (
          <>
            {/* free shipping progress */}
            <div className="border-b border-white/10 px-5 py-3">
              {t.freeShipping ? (
                <p className="flex items-center gap-2 text-sm text-success"><PartyPopper className="size-4" /> You've unlocked free delivery!</p>
              ) : (
                <p className="text-sm text-foreground/90">Add <span className="font-semibold text-primary">{money(t.remainingForFreeShipping)}</span> more for <span className="font-semibold">free delivery</span></p>
              )}
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all duration-500" style={{ width: `${t.freeShippingProgress}%` }} />
              </div>
            </div>

            {/* items */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {cart.cart.map((l) => (
                <div key={l.productId} className="flex gap-3">
                  {l.image ? <img src={l.image} alt="" className="size-16 shrink-0 rounded-xl object-cover ring-1 ring-white/10" /> : <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-white/10"><Package className="size-6 text-muted-foreground" /></div>}
                  <div className="min-w-0 flex-1">
                    <Link href={l.slug ? `/shop/${l.slug}` : "/shop"} onClick={() => setOpen(false)} className="line-clamp-1 text-sm font-medium transition hover:text-primary">{l.name}</Link>
                    <p className="text-sm font-semibold text-gradient">{money(l.unitPrice)}</p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="glass-2 flex items-center rounded-lg">
                        <button onClick={() => cart.setQty(l.productId, l.quantity - 1)} aria-label="Decrease" className="press grid size-7 place-items-center hover:text-primary"><Minus className="size-3" /></button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">{l.quantity}</span>
                        <button onClick={() => cart.setQty(l.productId, l.quantity + 1)} aria-label="Increase" className="press grid size-7 place-items-center hover:text-primary"><Plus className="size-3" /></button>
                      </div>
                      <button onClick={() => cart.remove(l.productId)} aria-label="Remove" className="press text-muted-foreground transition hover:text-destructive"><Trash2 className="size-4" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* footer */}
            <div className="border-t border-white/10 px-5 py-4">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-lg font-bold text-gradient tabular-nums">{money(t.subtotal)}</span>
              </div>
              <div className="flex gap-2">
                <Link href="/cart" onClick={() => setOpen(false)} className="flex-1"><GlassButton variant="secondary" className="w-full">View Cart</GlassButton></Link>
                <Link href="/checkout" onClick={() => setOpen(false)} className="flex-1"><GlassButton className="w-full">Checkout <ArrowRight className="size-4" /></GlassButton></Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
