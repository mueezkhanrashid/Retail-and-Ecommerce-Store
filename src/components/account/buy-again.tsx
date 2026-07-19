"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { RotateCw, ShoppingCart, Package } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";
import { SmartImage } from "@/components/ui/smart-image";
import { useCart } from "@/hooks/use-cart";
import { useCurrency } from "@/components/currency-provider";
import { openCartDrawer } from "@/components/storefront/cart-drawer";

/**
 * "Buy again" quick strip on the account home. Collects the most-recently
 * purchased products from the customer's orders and shows them with a one-tap
 * add-to-cart — a proven repeat-purchase driver. Reuses /api/shop/compare to
 * fetch live product cards (image, price, stock) by id.
 */
export function BuyAgain({ orders }: { orders: any[] }) {
  const cart = useCart();
  const { money } = useCurrency();

  // Unique product ids across orders, most-recent first (orders come newest-first).
  const ids = React.useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const o of orders ?? []) {
      for (const it of o.items ?? []) {
        if (it.productId && !seen.has(it.productId)) { seen.add(it.productId); out.push(it.productId); }
      }
    }
    return out.slice(0, 12);
  }, [orders]);

  const { data } = useSWR(ids.length ? `/api/shop/compare?ids=${ids.join(",")}` : null);
  const products: any[] = data?.data ?? [];

  if (ids.length === 0 || products.length === 0) return null;

  function add(p: any) {
    cart.add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice, image: p.image, slug: p.slug });
    openCartDrawer();
    toast.success("Added to cart");
  }

  return (
    <GlassCard className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <RotateCw className="size-5 text-primary" />
        <h2 className="text-lg font-semibold">Buy it again</h2>
      </div>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {products.map((p) => (
          <div key={p.id} className="w-36 shrink-0">
            <Link href={`/shop/${p.slug}`} className="block">
              <div className="relative aspect-square overflow-hidden rounded-xl ring-1 ring-white/10">
                {p.image ? <SmartImage src={p.image} alt={p.name} sizes="144px" /> : <div className="grid size-full place-items-center bg-white/5"><Package className="size-8 text-muted-foreground" /></div>}
              </div>
              <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs font-medium leading-snug hover:text-primary">{p.name}</p>
            </Link>
            <div className="mt-1 flex items-center justify-between gap-1">
              <span className="text-sm font-bold text-gradient">{money(p.sellingPrice)}</span>
              <button
                onClick={() => add(p)}
                disabled={!p.inStock}
                aria-label={`Add ${p.name} to cart`}
                className="press grid size-8 place-items-center rounded-lg btn-gradient text-primary-foreground shadow-glow-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShoppingCart className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
