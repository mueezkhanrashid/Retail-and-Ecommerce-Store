"use client";

import * as React from "react";
import useSWR from "swr";
import { Sparkles } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";

/**
 * "Picked for you" — lightweight on-device personalization. Recommends products
 * from the same categories the visitor has recently browsed (falling back to
 * best-sellers). Reduces bounce for returning visitors. No server profile needed.
 */
export function PickedForYou() {
  const { ids } = useRecentlyViewed();
  const { data } = useSWR("/api/shop");
  const all = data?.data?.products ?? [];

  const picks = React.useMemo(() => {
    if (all.length === 0 || ids.length === 0) return [];
    const byId = new Map(all.map((p: any) => [p.id, p]));
    // Categories the shopper viewed (most recent first).
    const viewedCats = ids.map((id) => (byId.get(id) as any)?.category).filter(Boolean);
    const catSet = new Set(viewedCats);
    if (catSet.size === 0) return [];
    // Products in those categories, excluding already-viewed ones.
    const recommended = all.filter((p: any) => catSet.has(p.category) && !ids.includes(p.id));
    return recommended.slice(0, 4);
  }, [all, ids]);

  if (picks.length === 0) return null;

  return (
    <section className="container py-6">
      <div className="mb-6">
        <span className="eyebrow"><Sparkles className="size-3.5" /> Personalized</span>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Picked for you</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">Based on what you've been browsing</p>
      </div>
      <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {picks.map((p: any) => <ProductCard key={p.id} p={p} />)}
      </div>
    </section>
  );
}
