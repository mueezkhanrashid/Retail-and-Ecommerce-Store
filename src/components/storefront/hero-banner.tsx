"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingCart, ArrowRight, Star, Flame, ChevronLeft, ChevronRight, Package, Check, Sparkles, Tag } from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { useCurrency } from "@/components/currency-provider";
import { useCart } from "@/hooks/use-cart";
import { openCartDrawer } from "@/components/storefront/cart-drawer";
import { cn } from "@/lib/utils";

export interface BannerProduct {
  id: string; name: string; slug: string; sellingPrice: number;
  image: string | null; category?: string; rating?: number; reviewCount?: number; inStock?: boolean;
  /** What earned this slide its spot — drives the corner badge. */
  kind?: "trending" | "featured" | "deal";
}

const ROTATE_MS = 10_000; // user asked for a new image every ~10 seconds

const KIND_META: Record<NonNullable<BannerProduct["kind"]>, { label: string; icon: any }> = {
  trending: { label: "Trending Now", icon: Flame },
  featured: { label: "Featured", icon: Sparkles },
  deal: { label: "Hot Deal", icon: Tag },
};

/**
 * ============================================================
 *  HERO BANNER — full-width, Amazon/Daraz-style product carousel
 * ------------------------------------------------------------
 *  A wide, edge-to-edge banner that auto-rotates the current TRENDING / FEATURED
 *  / DEAL products every 10 seconds. Each slide is a large lifestyle-style panel:
 *  big product image on one side, headline + price + CTA on the other, with a
 *  gradient wash, corner badge, side arrows, dots and a 10s progress bar. Pauses
 *  on hover, respects reduced-motion, and keeps working add-to-cart / view.
 * ============================================================
 */
export function HeroBanner({ products }: { products: BannerProduct[] }) {
  const { money } = useCurrency();
  const cart = useCart();
  const [idx, setIdx] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [added, setAdded] = React.useState(false);
  const slides = products.slice(0, 6);

  const lenRef = React.useRef(slides.length);
  lenRef.current = slides.length;

  const go = React.useCallback((n: number) => {
    setIdx((cur) => (n + lenRef.current) % Math.max(1, lenRef.current));
  }, []);

  React.useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const t = window.setInterval(() => setIdx((c) => (c + 1) % Math.max(1, lenRef.current)), ROTATE_MS);
    return () => window.clearInterval(t);
  }, [slides.length, paused]);

  if (slides.length === 0) {
    return <div className="aspect-[16/9] w-full animate-pulse rounded-3xl bg-white/5 sm:aspect-[21/9] lg:aspect-[24/8]" />;
  }

  const current = slides[idx];
  const kind = current.kind || "trending";
  const KindIcon = KIND_META[kind].icon;

  function addCurrent() {
    cart.add({ productId: current.id, name: current.name, unitPrice: current.sellingPrice, image: current.image, slug: current.slug });
    setAdded(true);
    openCartDrawer();
    window.setTimeout(() => setAdded(false), 1400);
  }

  return (
    <div
      className="group relative w-full overflow-hidden rounded-3xl ring-1 ring-white/10 shadow-glass-lg"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      {/* progress bar */}
      {slides.length > 1 && !paused && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[3px] overflow-hidden">
          <div key={idx} className="hero-progress h-full bg-gradient-to-r from-primary via-accent to-secondary" style={{ animationDuration: `${ROTATE_MS}ms` }} />
        </div>
      )}

      {/* Slides */}
      <div className="relative aspect-[16/10] w-full sm:aspect-[21/9] lg:aspect-[24/8]">
        {slides.map((p, i) => {
          const k = p.kind || "trending";
          const meta = KIND_META[k];
          const Icon = meta.icon;
          return (
            <div
              key={p.id}
              aria-hidden={i !== idx}
              className={cn(
                "absolute inset-0 transition-opacity duration-700 ease-out",
                i === idx ? "opacity-100" : "pointer-events-none opacity-0"
              )}
            >
              {/* Background: blurred product image fills the whole banner for a rich, edge-to-edge look */}
              <div className="absolute inset-0">
                {p.image ? (
                  <SmartImage src={p.image} alt="" sizes="100vw" className="scale-110 opacity-40 blur-2xl" />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/40" />
                <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
              </div>

              {/* Content grid: text (left) + crisp product image (right) */}
              <div className="relative z-10 grid h-full grid-cols-1 items-center gap-2 px-5 py-4 sm:px-8 md:grid-cols-[1.1fr_0.9fr] md:px-12">
                {/* Text side */}
                <div className="max-w-xl">
                  <span className="chip mb-2 inline-flex shadow-glass sm:mb-3">
                    <Icon className="size-3.5 text-primary" /> {meta.label}
                  </span>
                  {p.category && (
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{p.category}</p>
                  )}
                  <Link
                    href={`/shop/${p.slug}`}
                    title={p.name}
                    className="block text-balance text-xl font-extrabold leading-tight tracking-tight transition-colors hover:text-primary sm:text-2xl md:text-3xl lg:text-4xl"
                  >
                    {p.name}
                  </Link>

                  <div className="mt-2 flex items-center gap-3 sm:mt-3">
                    {p.rating ? (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold">
                        <Star className="size-4 fill-warning text-warning" /> {p.rating.toFixed(1)}
                        {p.reviewCount ? <span className="text-xs font-normal text-muted-foreground">({p.reviewCount})</span> : null}
                      </span>
                    ) : null}
                    <span className="text-2xl font-extrabold tracking-tight text-gradient sm:text-3xl">{money(p.sellingPrice)}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2.5 sm:mt-4">
                    <Link
                      href={`/shop/${p.slug}`}
                      className="press inline-flex h-11 items-center gap-1.5 rounded-xl glass-2 px-4 text-sm font-medium ring-1 ring-white/15 transition hover:-translate-y-0.5 hover:ring-primary/40"
                    >
                      Shop Now <ArrowRight className="size-4" />
                    </Link>
                    {i === idx && (
                      <button
                        disabled={p.inStock === false}
                        onClick={addCurrent}
                        aria-label={`Add ${p.name} to cart`}
                        className={cn(
                          "press inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-primary-foreground shadow-glow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0",
                          added ? "bg-success" : "btn-gradient"
                        )}
                      >
                        {added ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
                        {added ? "Added" : "Add to Cart"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Product image side */}
                <Link href={`/shop/${p.slug}`} className="relative hidden h-full items-center justify-center md:flex">
                  <div className="relative aspect-square w-full max-w-[300px] overflow-hidden rounded-2xl ring-1 ring-white/10 lg:max-w-[340px]">
                    {p.image ? (
                      <SmartImage
                        src={p.image}
                        alt={p.name}
                        priority={i === 0}
                        sizes="(max-width: 1024px) 40vw, 340px"
                        className={cn("transition-transform ease-out", i === idx ? "scale-105" : "scale-100")}
                        style={{ transitionDuration: "6000ms" }}
                      />
                    ) : (
                      <div className="grid size-full place-items-center bg-white/5"><Package className="size-16 text-muted-foreground" /></div>
                    )}
                  </div>
                </Link>
              </div>
            </div>
          );
        })}

        {/* Arrows */}
        {slides.length > 1 && (
          <>
            <button onClick={() => go(idx - 1)} aria-label="Previous"
              className="press absolute left-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white opacity-0 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/60 hover:ring-primary/50 group-hover:opacity-100 max-md:opacity-100">
              <ChevronLeft className="size-5" />
            </button>
            <button onClick={() => go(idx + 1)} aria-label="Next"
              className="press absolute right-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white opacity-0 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/60 hover:ring-primary/50 group-hover:opacity-100 max-md:opacity-100">
              <ChevronRight className="size-5" />
            </button>
          </>
        )}

        {/* Dots */}
        {slides.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === idx}
                className={cn("h-2 rounded-full transition-all", i === idx ? "w-7 bg-primary" : "w-2 bg-white/35 hover:bg-white/60")}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
