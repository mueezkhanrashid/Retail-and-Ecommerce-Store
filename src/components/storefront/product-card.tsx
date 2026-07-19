"use client";

import Link from "next/link";
import { Heart, Package, ShoppingBag, Check, Star } from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { toast } from "sonner";
import * as React from "react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/components/currency-provider";
import { useCart, useWishlist } from "@/hooks/use-cart";
import { openCartDrawer } from "@/components/storefront/cart-drawer";

/**
 * Premium editorial product card: soft image panel with a smooth zoom, a
 * discreet wishlist toggle, and an "Add to cart" reveal on hover; then category,
 * name, rating and price. Unified indigo accent, refined micro-interactions.
 */
export function ProductCard({ p }: { p: any }) {
  const cart = useCart();
  const { money } = useCurrency();
  const wish = useWishlist();
  const [added, setAdded] = React.useState(false);
  const wished = wish.has(p.id);

  const compareAt = p.compareAtPrice && p.compareAtPrice > p.sellingPrice ? p.compareAtPrice : 0;
  const showCompare = compareAt > p.sellingPrice;
  const off = showCompare ? Math.round(((compareAt - p.sellingPrice) / compareAt) * 100) : 0;

  function addToCart(e: React.MouseEvent) {
    e.preventDefault();
    if (!p.inStock) return;
    cart.add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice, image: p.image, slug: p.slug });
    setAdded(true);
    openCartDrawer();
    setTimeout(() => setAdded(false), 1400);
  }

  return (
    <div className="group flex flex-col">
      <Link href={`/shop/${p.slug}`} className="relative block aspect-square overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] st-panel transition-all duration-300 group-hover:border-[var(--line-2)] group-hover:shadow-[0_18px_44px_-24px_rgba(15,17,32,.28)]">
        {p.image ? (
          <SmartImage src={p.image} alt={p.name} fit="cover" sizes="(max-width:640px) 45vw, 320px" className="st-zoom" />
        ) : (
          <div className="grid size-full place-items-center"><Package className="size-9 st-faint" /></div>
        )}

        {/* tags */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {!p.inStock ? (
            <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide st-muted ring-1 ring-[var(--line)]">Sold out</span>
          ) : (
            <>
              {off > 0 && <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">−{off}%</span>}
              {p.isFeatured && <span className="rounded-md bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Featured</span>}
            </>
          )}
        </div>

        {/* wishlist */}
        <button
          onClick={(e) => { e.preventDefault(); wish.toggle(p.id); toast.success(wished ? "Removed from wishlist" : "Saved to wishlist"); }}
          className={cn(
            "absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white shadow-sm ring-1 ring-[var(--line)] transition-all duration-300 hover:scale-110",
            wished ? "opacity-100" : "opacity-0 translate-y-[-4px] group-hover:translate-y-0 group-hover:opacity-100"
          )}
          aria-label="Wishlist"
        >
          <Heart className={cn("size-4 transition-colors", wished ? "fill-[var(--accent)] text-[var(--accent)]" : "st-body")} />
        </button>

        {/* add to cart */}
        <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button disabled={!p.inStock} onClick={addToCart} className={cn("st-btn st-btn-sm w-full", added ? "bg-[#16a34a] text-white" : "st-btn-primary")}>
            {added ? <><Check className="size-4" /> Added to cart</> : <><ShoppingBag className="size-4" /> {p.inStock ? "Add to cart" : "Sold out"}</>}
          </button>
        </div>
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-2">
          {p.category && <p className="text-[11px] font-medium uppercase tracking-[0.1em] st-faint">{p.category}</p>}
          {p.rating > 0 && (
            <span className="inline-flex items-center gap-1 text-[11.5px] st-muted">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />{p.rating?.toFixed(1)}
            </span>
          )}
        </div>
        <Link href={`/shop/${p.slug}`} className="st-link-accent mt-1.5 min-h-[2.4rem] st-clamp-2 text-[15px] font-medium leading-snug st-ink">{p.name}</Link>
        <div className="mt-2 flex items-baseline gap-2.5">
          <span className="text-[15px] font-semibold st-ink">{money(p.sellingPrice)}</span>
          {showCompare && <span className="text-[13px] st-faint line-through">{money(compareAt)}</span>}
        </div>
      </div>
    </div>
  );
}
