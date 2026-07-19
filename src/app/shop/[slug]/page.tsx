"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { Star, Heart, ShoppingCart, Minus, Plus, Truck, ShieldCheck, RotateCcw, PenLine, Search, Package, Tag, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea } from "@/components/glass/glass-input";
import { ProductCard } from "@/components/storefront/product-card";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/components/currency-provider";
import { useCart, useWishlist } from "@/hooks/use-cart";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { RecentlyViewed } from "@/components/storefront/recently-viewed";
import { FrequentlyBought } from "@/components/storefront/frequently-bought";
import { BundleUpsell } from "@/components/storefront/bundle-upsell";
import { ProductReviews } from "@/components/storefront/product-reviews";
import { ProductQA } from "@/components/storefront/product-qa";
import { BackInStock } from "@/components/storefront/back-in-stock";
import { useI18n } from "@/components/i18n-provider";
import { ShareButtons } from "@/components/storefront/share-buttons";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { openCartDrawer } from "@/components/storefront/cart-drawer";
import { apiPost } from "@/hooks/use-api";
import { estimatedDelivery, FREE_SHIPPING_THRESHOLD } from "@/lib/shipping";

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { data, isLoading } = useSWR(`/api/shop/${slug}`);
  const p = data?.data?.product;
  const related = data?.data?.related ?? [];
  const fbt = data?.data?.frequentlyBoughtTogether ?? [];
  const bundles = data?.data?.bundles ?? [];
  const [qty, setQty] = React.useState(1);
  const cart = useCart();
  const wish = useWishlist();
  const { money } = useCurrency();
  const { t } = useI18n();
  const { track } = useRecentlyViewed();

  // Record this product as recently viewed once loaded.
  React.useEffect(() => { if (p?.id) track(p.id); }, [p?.id, track]);

  // Loading: show skeleton only while the request is genuinely in flight.
  if (isLoading) {
    return <div className="container grid gap-8 py-8 lg:grid-cols-2"><Skeleton className="aspect-square rounded-2xl" /><div className="space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-24" /></div></div>;
  }

  // Not found: the slug doesn't match any product (broken/old link) — show a
  // clear empty state with a way back instead of an infinite spinner.
  if (!p) {
    return (
      <div className="container py-20">
        <GlassCard className="mx-auto max-w-md p-10 text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-white/5 ring-1 ring-white/10">
            <Search className="size-7 text-muted-foreground" />
          </div>
          <h1 className="text-xl font-bold">Product not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This product may have been removed or the link is incorrect.
          </p>
          <Link href="/shop" className="mt-6 inline-block">
            <GlassButton>Browse all products</GlassButton>
          </Link>
        </GlassCard>
      </div>
    );
  }

  const addCurrent = () => { cart.add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice, image: p.images[0]?.url, slug: p.slug }, qty); openCartDrawer(); };

  return (
    <div className="st-container py-8 pb-28 lg:pb-12">
      <Breadcrumbs items={[{ label: "Shop", href: "/shop" }, ...(p.category ? [{ label: p.category.name, href: `/shop?category=${p.category.slug}` }] : []), { label: p.name }]} />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start lg:max-w-[520px]">
          <ProductGallery images={p.images} name={p.name} />
        </div>

        <div>
          {p.category && <p className="text-sm text-muted-foreground">{p.category.name}{p.brand && ` · ${p.brand.name}`}</p>}
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{p.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-3xl font-bold st-accent">{money(p.sellingPrice)}</p>
            {p.inStock > 0
              ? <Badge variant="success">In stock · {p.inStock} left</Badge>
              : <Badge variant="destructive">Out of stock</Badge>}
          </div>

          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className="flex items-center gap-0.5 text-warning">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={cn("size-4", i < Math.round(p.rating) && "fill-warning")} />)}</span>
            <span className="text-muted-foreground">{p.rating.toFixed(1)}</span>
            <a href="#reviews" className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">({p.reviewCount} reviews)</a>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.description}</p>

          <div className="mt-6 flex items-center gap-3">
            <div className="glass-2 flex items-center rounded-xl">
              <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity" className="press grid size-11 place-items-center hover:text-primary"><Minus className="size-4" /></button>
              <span className="w-10 text-center font-medium tabular-nums">{qty}</span>
              <button onClick={() => setQty(Math.min(p.inStock, qty + 1))} aria-label="Increase quantity" className="press grid size-11 place-items-center hover:text-primary"><Plus className="size-4" /></button>
            </div>
            <GlassButton size="lg" disabled={!p.inStock} className="flex-1" onClick={addCurrent}>
              <ShoppingCart className="size-4" /> Add to Cart
            </GlassButton>
            <GlassButton size="icon" variant="secondary" aria-label={wish.has(p.id) ? "Remove from wishlist" : "Save to wishlist"} onClick={() => { wish.toggle(p.id); toast.success(wish.has(p.id) ? "Removed from wishlist" : "Saved to wishlist"); }}>
              <Heart className={cn("size-4", wish.has(p.id) && "fill-destructive text-destructive")} />
            </GlassButton>
          </div>

          {!p.inStock && <BackInStock productId={p.id} />}

          {/* Delivery estimate + free-shipping hint — answers "when will I get it?" */}
          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
            <p className="flex items-center gap-2">
              <Truck className="size-4 text-primary" />
              <span className="text-muted-foreground">Get it by</span>
              <span className="font-medium">{estimatedDelivery()}</span>
            </p>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" />
              Free delivery on orders over Rs {(FREE_SHIPPING_THRESHOLD / 100).toLocaleString()} · Cash on delivery available
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs">
            <div className="glass-1 rounded-xl p-3"><Truck className="mx-auto mb-1 size-5 text-primary" />Fast Delivery</div>
            <div className="glass-1 rounded-xl p-3"><ShieldCheck className="mx-auto mb-1 size-5 text-primary" />Warranty</div>
            <div className="glass-1 rounded-xl p-3"><RotateCcw className="mx-auto mb-1 size-5 text-primary" />Easy Returns</div>
          </div>

          <ShareButtons title={p.name} />

          {/* Product details panel — balances the column & answers spec questions */}
          <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.02]">
            <p className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm font-semibold">
              <Package className="size-4 text-primary" /> Product details
            </p>
            <dl className="divide-y divide-white/5 text-sm">
              {p.brand?.name && (
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Brand</dt>
                  <dd className="font-medium">{p.brand.name}</dd>
                </div>
              )}
              {p.category?.name && (
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Category</dt>
                  <dd className="font-medium">{p.category.name}</dd>
                </div>
              )}
              {p.sku && (
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">SKU</dt>
                  <dd className="font-mono text-xs">{p.sku}</dd>
                </div>
              )}
              {p.weight ? (
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Weight</dt>
                  <dd className="font-medium">{p.weight} g</dd>
                </div>
              ) : null}
              {p.dimensions && (
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">Dimensions</dt>
                  <dd className="font-medium">{p.dimensions}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-muted-foreground">Availability</dt>
                <dd className="flex items-center gap-1.5 font-medium">
                  {p.inStock > 0
                    ? <><BadgeCheck className="size-4 text-success" /> In stock</>
                    : <span className="text-destructive">Out of stock</span>}
                </dd>
              </div>
            </dl>
            {p.tags && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 px-4 py-3">
                <Tag className="size-3.5 text-muted-foreground" />
                {p.tags.split(",").map((tag: string) => tag.trim()).filter(Boolean).slice(0, 6).map((tag: string) => (
                  <span key={tag} className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-muted-foreground ring-1 ring-white/10">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ProductReviews productId={p.id} reviewCount={p.reviewCount} />

      <ProductQA productId={p.id} />

      <FrequentlyBought
        product={{ id: p.id, name: p.name, slug: p.slug, sellingPrice: p.sellingPrice, image: p.images[0]?.url ?? null }}
        suggestions={fbt}
      />

      <BundleUpsell bundles={bundles} />

      {related.length > 0 && (
        <div className="mt-12">
          <h2 className="mb-4 text-xl font-bold">{t("product.relatedTitle", "You may also like")}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((r: any) => <ProductCard key={r.id} p={{ ...r, inStock: true, reviewCount: 0 }} />)}
          </div>
        </div>
      )}

      <RecentlyViewed excludeId={p.id} />

      {/* Sticky mobile add-to-cart bar */}
      <div className="mobile-action-bar fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-white/10 glass-3 p-3 lg:hidden">
        <div>
          <p className="text-[11px] text-muted-foreground">Price</p>
          <p className="text-lg font-bold st-accent leading-none">{money(p.sellingPrice)}</p>
        </div>
        <GlassButton className="flex-1" disabled={!p.inStock} onClick={addCurrent}>
          <ShoppingCart className="size-4" /> {p.inStock ? "Add to Cart" : "Out of stock"}
        </GlassButton>
      </div>
    </div>
  );
}
