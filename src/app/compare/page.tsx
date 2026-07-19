"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { Scale, X, ShoppingCart, Star, Check, Minus, ArrowLeft } from "lucide-react";
import { StoreShell } from "@/components/storefront/store-shell";
import { GlassButton } from "@/components/glass/glass-button";
import { EmptyState } from "@/components/ui/primitives";
import { SmartImage } from "@/components/ui/smart-image";
import { useCompare } from "@/hooks/use-compare";
import { useCart } from "@/hooks/use-cart";
import { useCurrency } from "@/components/currency-provider";
import { openCartDrawer } from "@/components/storefront/cart-drawer";
import { toast } from "sonner";

export default function ComparePage() {
  const { ids, count, remove, clear } = useCompare();
  const cart = useCart();
  const { money } = useCurrency();
  const { data, isLoading } = useSWR(count > 0 ? `/api/shop/compare?ids=${ids.join(",")}` : null);
  const items: any[] = data?.data ?? [];

  function addToCart(p: any) {
    cart.add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice, image: p.image, slug: p.slug });
    openCartDrawer();
    toast.success("Added to cart");
  }

  // Rows of the comparison table. Each renders a value per product.
  const rows: { label: string; render: (p: any) => React.ReactNode }[] = [
    { label: "Price", render: (p) => <span className="text-base font-bold text-gradient">{money(p.sellingPrice)}</span> },
    { label: "Rating", render: (p) => p.rating > 0
      ? <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-warning text-warning" />{p.rating.toFixed(1)} <span className="text-xs text-muted-foreground">({p.reviewCount})</span></span>
      : <span className="text-muted-foreground">—</span> },
    { label: "Brand", render: (p) => p.brand || <span className="text-muted-foreground">—</span> },
    { label: "Category", render: (p) => p.category || <span className="text-muted-foreground">—</span> },
    { label: "Availability", render: (p) => p.inStock
      ? <span className="inline-flex items-center gap-1 text-success"><Check className="size-4" /> In stock</span>
      : <span className="inline-flex items-center gap-1 text-destructive"><Minus className="size-4" /> Out of stock</span> },
    { label: "Weight", render: (p) => p.weight ? `${p.weight} g` : <span className="text-muted-foreground">—</span> },
    { label: "Dimensions", render: (p) => p.dimensions || <span className="text-muted-foreground">—</span> },
    { label: "Tags", render: (p) => p.tags
      ? <span className="text-xs text-muted-foreground">{String(p.tags).split(",").map((t: string) => t.trim()).filter(Boolean).slice(0, 4).join(", ")}</span>
      : <span className="text-muted-foreground">—</span> },
  ];

  return (
    <StoreShell>
      <div className="container py-8">
        <Link href="/shop" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Continue shopping</Link>
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">Compare <span className="text-gradient">products</span></h1>
          {count > 0 && <GlassButton variant="ghost" size="sm" onClick={clear}>Clear all</GlassButton>}
        </div>

        {count === 0 ? (
          <EmptyState
            icon={<Scale />}
            title="Nothing to compare yet"
            description="Tap the compare icon on any product to add it here, then see them side by side."
            action={<Link href="/shop"><GlassButton><ShoppingCart className="size-4" /> Browse products</GlassButton></Link>}
          />
        ) : isLoading ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-32 bg-[hsl(var(--card))] p-3 text-left align-bottom text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {items.length} product{items.length === 1 ? "" : "s"}
                  </th>
                  {items.map((p) => (
                    <th key={p.id} className="min-w-[180px] border-l border-white/10 p-3 align-top">
                      <div className="relative">
                        <button onClick={() => remove(p.id)} aria-label={`Remove ${p.name}`} className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-white/10 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"><X className="size-3.5" /></button>
                        <Link href={`/shop/${p.slug}`} className="block">
                          <div className="relative mx-auto aspect-square w-24 overflow-hidden rounded-xl ring-1 ring-white/10">
                            {p.image ? <SmartImage src={p.image} alt={p.name} sizes="96px" /> : null}
                          </div>
                          <p className="mt-2 line-clamp-2 text-center text-sm font-semibold leading-snug hover:text-primary">{p.name}</p>
                        </Link>
                        <GlassButton size="sm" className="mt-2 w-full" disabled={!p.inStock} onClick={() => addToCart(p)}>
                          <ShoppingCart className="size-4" /> Add
                        </GlassButton>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.label} className={i % 2 ? "bg-white/[0.02]" : ""}>
                    <td className="sticky left-0 z-10 bg-[hsl(var(--card))] p-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{row.label}</td>
                    {items.map((p) => (
                      <td key={p.id} className="border-l border-white/10 p-3 align-top">{row.render(p)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </StoreShell>
  );
}
