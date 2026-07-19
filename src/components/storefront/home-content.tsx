"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, ArrowUpRight, Truck, RotateCcw, ShieldCheck, Headset, Package, Star, Sparkles } from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { ProductCard } from "@/components/storefront/product-card";
import { useCurrency } from "@/components/currency-provider";
import { ProductCardSkeleton } from "@/components/ui/primitives";
import { Reveal } from "@/hooks/use-reveal";
import { toast } from "sonner";

const TRUST = [
  { icon: Truck, title: "Free shipping", sub: "On orders over Rs 5,000" },
  { icon: RotateCcw, title: "7-day returns", sub: "Hassle-free & fast" },
  { icon: ShieldCheck, title: "Secure checkout", sub: "Encrypted & protected" },
  { icon: Headset, title: "24 / 7 support", sub: "We're always here" },
];

function SectionHead({ kicker, title, href, hrefLabel = "View all" }: { kicker: string; title: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-9 flex items-end justify-between gap-6">
      <div>
        <p className="st-kicker">{kicker}</p>
        <h2 className="st-title mt-2.5">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium st-accent">
          {hrefLabel} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export function HomeContent() {
  const { data: featRes, isLoading } = useSWR("/api/shop?sort=");
  const { data: bestRes } = useSWR("/api/shop?sort=best");
  const { data: newRes } = useSWR("/api/shop?sort=new");

  const featured: any[] = featRes?.data?.products ?? [];
  const best: any[] = bestRes?.data?.products ?? [];
  const arrivals: any[] = newRes?.data?.products ?? [];
  const categories: any[] = featRes?.data?.categories ?? [];

  const heroItems = featured.filter((p) => p.image).slice(0, 4);

  return (
    <div>
      <Hero items={heroItems} loading={isLoading} />

      {/* Trust strip */}
      <section className="border-y border-[var(--line)] bg-[var(--panel-2)]">
        <div className="st-container grid grid-cols-2 gap-x-6 gap-y-5 py-7 md:grid-cols-4">
          {TRUST.map((t) => (
            <div key={t.title} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[var(--accent)] ring-1 ring-[var(--line)]">
                <t.icon className="size-[18px]" strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold st-ink">{t.title}</p>
                <p className="truncate text-[11.5px] st-faint">{t.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="st-container py-20">
        <Reveal><SectionHead kicker="Departments" title="Shop by category" href="/shop" /></Reveal>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categories.length === 0
            ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[104px] animate-pulse rounded-[var(--radius-lg)] bg-[var(--panel)]" />)
            : categories.slice(0, 8).map((c, i) => (
              <Reveal key={c.slug} delay={((i % 4) + 1) as 1 | 2 | 3 | 4}>
                <Link href={`/shop?category=${c.slug}`} className="group flex h-full items-center justify-between rounded-[var(--radius-lg)] border border-[var(--line)] bg-white px-5 py-6 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--accent)]/40 hover:shadow-[0_16px_40px_-22px_rgba(79,70,229,.35)]">
                  <div>
                    <p className="text-[15px] font-semibold st-ink transition-colors group-hover:st-accent">{c.name}</p>
                    <p className="mt-1 text-xs st-faint">{c._count?.products ?? 0} products</p>
                  </div>
                  <span className="grid size-8 place-items-center rounded-full text-[var(--faint)] transition-all duration-300 group-hover:bg-[var(--accent)] group-hover:text-white">
                    <ArrowUpRight className="size-4" />
                  </span>
                </Link>
              </Reveal>
            ))}
        </div>
      </section>

      {/* New Arrivals */}
      <section className="st-container pb-20">
        <Reveal><SectionHead kicker="Just in" title="New arrivals" href="/shop?sort=new" /></Reveal>
        <ProductGrid products={arrivals} loading={isLoading} />
      </section>

      {/* Editorial split banner */}
      <FeatureBanner product={best[0] || featured[0]} />

      {/* Best Sellers */}
      <section className="st-container py-20">
        <Reveal><SectionHead kicker="Loved by shoppers" title="Best sellers" href="/shop?sort=best" /></Reveal>
        <ProductGrid products={best} loading={isLoading} />
      </section>

      {/* Testimonials */}
      <Testimonials />

      {/* Newsletter */}
      <Newsletter />
    </div>
  );
}

function ProductGrid({ products, loading }: { products: any[]; loading: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-11 lg:grid-cols-4">
      {loading
        ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
        : products.slice(0, 8).map((p, i) => (
          <Reveal key={p.id} delay={((i % 4) + 1) as 1 | 2 | 3 | 4}><ProductCard p={p} /></Reveal>
        ))}
    </div>
  );
}

/* ---------------- Hero ---------------- */
function Hero({ items, loading }: { items: any[]; loading: boolean }) {
  const { money } = useCurrency();
  const [i, setI] = React.useState(0);
  const main = items[i];

  React.useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % items.length), 6500);
    return () => clearInterval(t);
  }, [items.length]);

  return (
    <section className="relative overflow-hidden border-b border-[var(--line)]">
      {/* soft indigo aura */}
      <div className="pointer-events-none absolute -right-32 -top-40 size-[520px] rounded-full bg-[var(--accent)]/[0.06] blur-3xl" />
      <div className="st-container relative grid items-stretch gap-0 md:grid-cols-2">
        {/* Copy */}
        <div className="flex flex-col justify-center py-16 md:py-28 md:pr-14">
          {loading || !main ? (
            <div className="space-y-4"><div className="h-4 w-32 animate-pulse rounded bg-[var(--panel)]" /><div className="h-14 w-3/4 animate-pulse rounded bg-[var(--panel)]" /><div className="h-4 w-2/3 animate-pulse rounded bg-[var(--panel)]" /><div className="h-12 w-40 animate-pulse rounded bg-[var(--panel)]" /></div>
          ) : (
            <>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--accent-3)] px-3 py-1 text-[11.5px] font-semibold st-accent">
                <Sparkles className="size-3.5" /> New season · {main.category ?? "Featured"}
              </span>
              <h1 className="mt-6 text-4xl font-semibold leading-[1.04] tracking-tight st-ink md:text-[3.7rem]">{main.name}</h1>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed st-muted">A considered selection of premium products — thoughtfully sourced and delivered fast across Pakistan.</p>
              <div className="mt-9 flex items-center gap-6">
                <Link href={`/shop/${main.slug}`} className="st-btn st-btn-accent">Shop now <ArrowRight className="size-4" /></Link>
                <Link href="/shop" className="st-link-accent text-sm font-medium">Browse all</Link>
              </div>
              <div className="mt-8 flex items-center gap-3 text-sm st-muted">
                <span className="flex -space-x-1.5">
                  {[1, 2, 3, 4].map((n) => <span key={n} className="size-6 rounded-full border-2 border-white bg-[var(--panel-2)]" />)}
                </span>
                <span className="flex items-center gap-1"><Star className="size-3.5 fill-amber-400 text-amber-400" /><span className="font-semibold st-ink">4.9</span> from 12,000+ shoppers</span>
              </div>
              {items.length > 1 && (
                <div className="mt-9 flex gap-2">
                  {items.map((_, idx) => <button key={idx} onClick={() => setI(idx)} className={idx === i ? "st-dot st-dot-active" : "st-dot"} aria-label={`Slide ${idx + 1}`} />)}
                </div>
              )}
            </>
          )}
        </div>
        {/* Image */}
        <div className="relative flex items-center justify-center border-t border-[var(--line)] bg-gradient-to-br from-[var(--panel)] to-[var(--panel-2)] md:border-l md:border-t-0">
          {main?.image ? (
            <div className="relative aspect-square w-full max-w-[460px] p-10">
              <div key={main.id} className="st-float size-full animate-[aria-msg-in_.5s_ease]">
                <SmartImage src={main.image} alt={main.name} fit="contain" priority sizes="(max-width:768px) 90vw, 460px" />
              </div>
              {/* floating price chip */}
              <div className="absolute bottom-8 left-6 rounded-xl border border-[var(--line)] bg-white/90 px-4 py-2.5 shadow-[0_10px_30px_-14px_rgba(15,17,32,.3)] backdrop-blur">
                <p className="text-[11px] st-faint">Starting at</p>
                <p className="text-lg font-semibold st-ink">{money(main.sellingPrice)}</p>
              </div>
            </div>
          ) : <div className="grid aspect-square w-full max-w-[460px] place-items-center"><Package className="size-20 st-faint" /></div>}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Feature banner (editorial split) ---------------- */
function FeatureBanner({ product }: { product?: any }) {
  const { money } = useCurrency();
  if (!product) return null;
  return (
    <section className="relative overflow-hidden border-y border-[var(--line)] bg-[var(--ink)] text-white">
      <div className="pointer-events-none absolute -left-20 top-1/2 size-[400px] -translate-y-1/2 rounded-full bg-[var(--accent)]/25 blur-[100px]" />
      <div className="st-container relative grid items-center gap-0 md:grid-cols-2">
        <div className="py-16 md:py-24 md:pr-12">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">Editor&apos;s pick</span>
          <h2 className="mt-5 text-3xl font-semibold tracking-tight text-white md:text-[2.7rem] md:leading-[1.1]">{product.name}</h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/65">Our most-loved product this month — premium quality at a price that makes sense. Now <span className="font-semibold text-white">{money(product.sellingPrice)}</span>.</p>
          <Link href={`/shop/${product.slug}`} className="mt-9 inline-flex items-center gap-2 rounded-[var(--radius)] bg-white px-5 py-3 text-sm font-semibold text-[var(--ink)] transition hover:bg-white/90">Discover <ArrowRight className="size-4" /></Link>
        </div>
        <div className="relative flex items-center justify-center border-t border-white/10 py-16 md:border-l md:border-t-0">
          <div className="relative aspect-square w-full max-w-[380px] px-8">
            {product.image ? <div className="st-float size-full rounded-2xl bg-white p-6"><SmartImage src={product.image} alt={product.name} fit="contain" sizes="380px" /></div> : <Package className="size-16 text-white/40" />}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Testimonials ---------------- */
function Testimonials() {
  const items = [
    { name: "Ayesha K.", city: "Lahore", text: "Fast delivery and the packaging felt genuinely premium. The AI assistant even helped me pick the right gift." },
    { name: "Bilal R.", city: "Karachi", text: "Checkout was seamless and cash-on-delivery made it effortless. Easily my favourite place to shop online." },
    { name: "Hina M.", city: "Islamabad", text: "Beautiful site, honest prices, and support replied within minutes. Everything just works." },
  ];
  return (
    <section className="border-t border-[var(--line)] bg-[var(--panel-2)]">
      <div className="st-container py-20">
        <Reveal><div className="mb-10 text-center"><p className="st-kicker">Loved by customers</p><h2 className="st-title mt-2.5">What shoppers say</h2></div></Reveal>
        <div className="grid gap-6 md:grid-cols-3">
          {items.map((t, i) => (
            <Reveal key={t.name} delay={((i % 3) + 1) as 1 | 2 | 3}>
              <figure className="flex h-full flex-col rounded-[var(--radius-lg)] border border-[var(--line)] bg-white p-7">
                <div className="flex gap-0.5 text-amber-400">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4 fill-current" />)}</div>
                <blockquote className="mt-4 flex-1 text-[14.5px] leading-relaxed st-body">“{t.text}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-[var(--accent-3)] text-[13px] font-semibold st-accent">{t.name[0]}</span>
                  <span><span className="block text-[13px] font-semibold st-ink">{t.name}</span><span className="block text-[11.5px] st-faint">{t.city}</span></span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Newsletter ---------------- */
function Newsletter() {
  const [email, setEmail] = React.useState("");
  return (
    <section className="border-t border-[var(--line)]">
      <div className="st-container flex flex-col items-center py-24 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-[var(--accent-3)] st-accent"><Sparkles className="size-5" /></span>
        <h2 className="st-title mt-6 max-w-lg">Get early access to new arrivals &amp; offers</h2>
        <p className="mt-3 max-w-md text-[15px] st-muted">Join our list — no spam, just the good stuff, occasionally.</p>
        <form
          onSubmit={(e) => { e.preventDefault(); if (email.includes("@")) { toast.success("Subscribed — watch your inbox."); setEmail(""); } else toast.error("Enter a valid email"); }}
          className="mt-8 flex w-full max-w-md items-center gap-2"
        >
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="you@example.com" className="st-input flex-1" />
          <button type="submit" className="st-btn st-btn-accent shrink-0">Subscribe</button>
        </form>
      </div>
    </section>
  );
}
