"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { Heart, Trash2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { StoreShell } from "@/components/storefront/store-shell";
import { ProductCard } from "@/components/storefront/product-card";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { useWishlist } from "@/hooks/use-cart";

export default function WishlistPage() {
  const wish = useWishlist();
  const { data, isLoading } = useSWR("/api/shop");
  const all = data?.data?.products ?? [];

  // Wishlisted products, filtered client-side from the catalogue.
  const items = React.useMemo(
    () => all.filter((p: any) => wish.ids.includes(p.id)),
    [all, wish.ids]
  );

  function clearAll() {
    wish.ids.forEach((id) => wish.toggle(id));
    toast.success("Wishlist cleared");
  }

  return (
    <StoreShell>
      <div className="container py-10">
        <div className="mb-8 flex flex-col gap-3 rise-in sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow">Saved for later</span>
            <h1 className="mt-2 flex items-center gap-2 text-3xl font-bold tracking-tight sm:text-4xl">
              <Heart className="size-7 text-primary" /> My <span className="text-gradient">Wishlist</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {items.length > 0 ? `${items.length} item${items.length !== 1 ? "s" : ""} saved` : "Items you love, kept in one place"}
            </p>
          </div>
          {items.length > 0 && (
            <GlassButton variant="secondary" size="sm" onClick={clearAll}>
              <Trash2 className="size-4" /> Clear all
            </GlassButton>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)}
          </div>
        ) : items.length === 0 ? (
          <GlassCard className="p-6">
            <EmptyState
              icon={<Heart />}
              title="Your wishlist is empty"
              description="Tap the heart on any product to save it here for later."
              action={<Link href="/shop"><GlassButton><ShoppingBag className="size-4" /> Browse products</GlassButton></Link>}
            />
          </GlassCard>
        ) : (
          <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {items.map((p: any) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </div>
    </StoreShell>
  );
}
