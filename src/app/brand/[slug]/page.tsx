"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import useSWR from "swr";
import Link from "next/link";
import { Store, Package, Star, ShoppingBag, ChevronRight } from "lucide-react";
import { StoreShell } from "@/components/storefront/store-shell";
import { ProductCard } from "@/components/storefront/product-card";
import { SmartImage } from "@/components/ui/smart-image";
import { Skeleton, EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const SORTS = [
  { key: "", label: "Featured" },
  { key: "new", label: "Newest" },
  { key: "best", label: "Best selling" },
  { key: "price_low", label: "Price: low to high" },
  { key: "price_high", label: "Price: high to low" },
];

export default function BrandStorePage() {
  const { slug } = useParams();
  const [sort, setSort] = React.useState("");
  const [category, setCategory] = React.useState("");
  const { data, isLoading, error } = useSWR(`/api/brands/${slug}?sort=${sort}`);
  const brand = data?.data?.brand;
  const categories = data?.data?.categories ?? [];
  const allProducts = data?.data?.products ?? [];
  const products = category ? allProducts.filter((p: any) => p.category === categories.find((c: any) => c.slug === category)?.name) : allProducts;
  const notFound = error || (data && !data.ok);

  return (
    <StoreShell>
      {notFound ? (
        <div className="st-container py-20">
          <div className="border border-[var(--line)] p-14 text-center">
            <EmptyState icon={<Store />} title="Store not found" description="This company store doesn't exist." action={<Link href="/brands" className="st-link mt-2 inline-block">Browse all brands</Link>} />
          </div>
        </div>
      ) : (
        <>
          {/* ---- Big brand banner ---- */}
          <section className="border-b border-[var(--line)] bg-[var(--ink)] text-white">
            <div className="st-container py-4">
              <nav className="flex items-center gap-1.5 text-xs text-white/50">
                <Link href="/" className="transition hover:text-white">Home</Link><ChevronRight className="size-3" />
                <Link href="/brands" className="transition hover:text-white">Brands</Link><ChevronRight className="size-3" />
                <span className="text-white/80">{brand?.name ?? "Store"}</span>
              </nav>
            </div>
            <div className="st-container grid items-center gap-10 pb-16 pt-6 md:grid-cols-[1.4fr_1fr]">
              <div>
                <div className="flex items-center gap-4">
                  <span className="grid size-16 shrink-0 place-items-center rounded-[var(--radius)] bg-white text-2xl font-bold text-[var(--ink)]">
                    {isLoading ? "…" : brand?.logo ? <img src={brand.logo} alt="" className="size-9 object-contain" /> : brand?.name?.[0]}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-white/50">Official store</span>
                </div>
                <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white md:text-5xl">{isLoading ? "Loading…" : brand?.name}</h1>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/60">{brand?.name ? `Discover the full range from ${brand.name} — quality products with fast nationwide delivery.` : ""}</p>
                {brand && (
                  <div className="mt-8 flex gap-10">
                    <div><p className="text-2xl font-semibold text-white">{brand.productCount}</p><p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-white/45">Products</p></div>
                    <div><p className="inline-flex items-center gap-1.5 text-2xl font-semibold text-white"><ShoppingBag className="size-5 text-white/70" /> {brand.totalSold}</p><p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-white/45">Sold</p></div>
                    <div><p className="inline-flex items-center gap-1.5 text-2xl font-semibold text-white"><Star className="size-5 fill-white text-white" /> {brand.avgRating || "—"}</p><p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-white/45">Rating</p></div>
                  </div>
                )}
              </div>
              {/* Feature image */}
              <div className="relative hidden aspect-[4/3] overflow-hidden rounded-[var(--radius)] bg-white md:block">
                {brand?.heroImage || brand?.image ? (
                  <SmartImage src={brand.heroImage || brand.image} alt={brand.name} fit="cover" sizes="440px" />
                ) : (
                  <div className="grid size-full place-items-center"><Package className="size-12 st-faint" /></div>
                )}
              </div>
            </div>
          </section>

          {/* ---- Products ---- */}
          <div className="st-container py-12">
            {/* Toolbar */}
            <div className="mb-8 flex flex-col gap-4 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {categories.length > 1 && (
                  <>
                    <button onClick={() => setCategory("")} className={cn("rounded-full border px-3.5 py-1.5 text-[13px] transition", !category ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line-2)] st-body hover:border-[var(--ink)]")}>All</button>
                    {categories.map((c: any) => (
                      <button key={c.slug} onClick={() => setCategory(c.slug)} className={cn("rounded-full border px-3.5 py-1.5 text-[13px] transition", category === c.slug ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line-2)] st-body hover:border-[var(--ink)]")}>{c.name} <span className="opacity-60">({c.count})</span></button>
                    ))}
                  </>
                )}
              </div>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-10 shrink-0 cursor-pointer border-b border-[var(--line-2)] bg-transparent pr-6 text-sm st-body outline-none focus:border-[var(--ink)]" aria-label="Sort">
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-[var(--radius)]" />)}</div>
            ) : products.length === 0 ? (
              <div className="border border-[var(--line)] p-14 text-center"><EmptyState icon={<Package />} title="No products" description="This store has no products in this view." /></div>
            ) : (
              <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
                {products.map((p: any) => <ProductCard key={p.id} p={p} />)}
              </div>
            )}
          </div>
        </>
      )}
    </StoreShell>
  );
}
