"use client";

import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { Skeleton, EmptyState, ProductCardSkeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const SORTS = [
  { key: "", label: "Featured" },
  { key: "new", label: "Newest" },
  { key: "best", label: "Best selling" },
  { key: "price_low", label: "Price: low to high" },
  { key: "price_high", label: "Price: high to low" },
];

function ShopContent() {
  const params = useSearchParams();
  const [q, setQ] = React.useState("");
  const [dq, setDq] = React.useState("");
  const [category, setCategory] = React.useState(params.get("category") ?? "");
  const [sort, setSort] = React.useState(params.get("sort") ?? "");

  React.useEffect(() => {
    setCategory(params.get("category") ?? "");
    setSort(params.get("sort") ?? "");
    setQ(params.get("q") ?? "");
  }, [params]);
  React.useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);

  const [maxPrice, setMaxPrice] = React.useState<number | null>(null);
  const [inStockOnly, setInStockOnly] = React.useState(false);

  const { data, isLoading } = useSWR(`/api/shop?q=${encodeURIComponent(dq)}&category=${category}&sort=${sort}`, { keepPreviousData: true });
  const categories = data?.data?.categories ?? [];
  const allProducts = data?.data?.products ?? [];

  const priceCeiling = React.useMemo(() => {
    const max = allProducts.reduce((m: number, p: any) => Math.max(m, p.sellingPrice), 0);
    return Math.max(1000, Math.ceil(max / 100 / 1000) * 1000);
  }, [allProducts]);

  const products = React.useMemo(() => allProducts.filter((p: any) => {
    if (inStockOnly && !p.inStock) return false;
    if (maxPrice != null && p.sellingPrice > maxPrice * 100) return false;
    return true;
  }), [allProducts, inStockOnly, maxPrice]);

  const activeName = category ? categories.find((c: any) => c.slug === category)?.name : null;

  return (
    <div className="st-container py-10">
      {/* Breadcrumb + heading */}
      <nav className="flex items-center gap-1.5 text-xs st-faint">
        <Link href="/" className="st-link">Home</Link><ChevronRight className="size-3" /><span className="st-body">{activeName || "Shop"}</span>
      </nav>
      <div className="mt-4 flex flex-col gap-2 border-b border-[var(--line)] pb-8 md:flex-row md:items-end md:justify-between">
        <h1 className="text-3xl font-semibold tracking-tight st-ink md:text-4xl">{activeName || "All products"}</h1>
        {!isLoading && <p className="text-sm st-muted">{products.length} product{products.length !== 1 ? "s" : ""}</p>}
      </div>

      <div className="grid gap-10 pt-8 lg:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] st-faint">Category</p>
              <div className="mt-4 space-y-0.5">
                <button onClick={() => setCategory("")} className={cn("block w-full text-left text-sm transition py-1.5", !category ? "st-ink font-medium" : "st-muted hover:st-ink")}>All products</button>
                {categories.map((c: any) => (
                  <button key={c.slug} onClick={() => setCategory(c.slug)} className={cn("flex w-full items-center justify-between py-1.5 text-left text-sm transition", category === c.slug ? "st-ink font-medium" : "st-muted hover:st-ink")}>
                    <span>{c.name}</span><span className="text-xs st-faint">{c._count?.products ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.16em] st-faint">Max price</p>
                <span className="text-xs st-muted">{maxPrice != null ? `Rs ${maxPrice.toLocaleString()}` : "Any"}</span>
              </div>
              <input type="range" min={0} max={priceCeiling} step={1000} value={maxPrice ?? priceCeiling}
                onChange={(e) => { const v = Number(e.target.value); setMaxPrice(v >= priceCeiling ? null : v); }}
                className="mt-4 w-full accent-[var(--ink)]" aria-label="Maximum price" />
            </div>
            <label className="flex cursor-pointer items-center justify-between border-t border-[var(--line)] pt-6 text-sm">
              <span className="st-body">In stock only</span>
              <button type="button" role="switch" aria-checked={inStockOnly} onClick={() => setInStockOnly((v) => !v)}
                className={cn("relative h-5 w-9 rounded-full transition", inStockOnly ? "bg-[var(--ink)]" : "bg-[var(--line-2)]")}>
                <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", inStockOnly ? "left-[18px]" : "left-0.5")} />
              </button>
            </label>
          </div>
        </aside>

        {/* Main */}
        <div>
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-0 top-1/2 size-4 -translate-y-1/2 st-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="h-10 w-full border-b border-[var(--line-2)] bg-transparent pl-6 text-sm st-ink outline-none transition focus:border-[var(--ink)] placeholder:text-[var(--faint)]" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-10 cursor-pointer border-b border-[var(--line-2)] bg-transparent pr-6 text-sm st-body outline-none focus:border-[var(--ink)]" aria-label="Sort">
              {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">{Array.from({ length: 9 }).map((_, i) => <ProductCardSkeleton key={i} />)}</div>
          ) : products.length === 0 ? (
            <div className="border border-[var(--line)] p-14 text-center"><EmptyState icon={<Search />} title="No products found" description="Try a different search or category." /></div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">
              {products.map((p: any) => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <React.Suspense fallback={<div className="st-container py-20"><Skeleton className="h-96 w-full" /></div>}>
      <ShopContent />
    </React.Suspense>
  );
}
