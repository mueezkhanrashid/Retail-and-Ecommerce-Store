"use client";

import useSWR from "swr";
import Link from "next/link";
import { Package, ArrowUpRight, ChevronRight, Store } from "lucide-react";
import { StoreShell } from "@/components/storefront/store-shell";
import { SmartImage } from "@/components/ui/smart-image";
import { Skeleton, EmptyState } from "@/components/ui/primitives";

export default function BrandsPage() {
  const { data, isLoading } = useSWR("/api/brands");
  const brands = (data?.data ?? []) as any[];

  return (
    <StoreShell>
      <div className="st-container py-10">
        {/* Breadcrumb + heading */}
        <nav className="flex items-center gap-1.5 text-xs st-faint">
          <Link href="/" className="st-link">Home</Link><ChevronRight className="size-3" /><span className="st-body">Brands</span>
        </nav>
        <div className="mt-4 border-b border-[var(--line)] pb-8">
          <p className="st-kicker">Official stores</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight st-ink md:text-4xl">Shop by brand</h1>
          <p className="mt-3 max-w-lg text-[15px] st-muted">Explore curated storefronts from the brands we carry — browse each company&apos;s full range in one place.</p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-[var(--radius)]" />)}
          </div>
        ) : brands.length === 0 ? (
          <div className="mt-8 border border-[var(--line)] p-14 text-center"><EmptyState icon={<Store />} title="No brands yet" description="Check back soon." /></div>
        ) : (
          <div className="grid grid-cols-1 gap-6 pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {brands.map((b) => (
              <Link key={b.slug} href={`/brand/${b.slug}`}
                className="group flex flex-col overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-white transition hover:shadow-[0_16px_50px_-24px_rgba(17,17,17,.28)]">
                {/* Cover image */}
                <div className="relative aspect-[16/9] overflow-hidden border-b border-[var(--line)] st-panel">
                  {b.image ? (
                    <SmartImage src={b.image} alt={b.name} fit="cover" sizes="(max-width:1024px) 50vw, 400px"
                      className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.05]" />
                  ) : (
                    <div className="grid size-full place-items-center"><Package className="size-9 st-faint" /></div>
                  )}
                </div>
                {/* Info */}
                <div className="flex flex-1 items-center justify-between gap-4 px-6 py-6">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold st-ink">{b.name}</p>
                    <p className="mt-1 text-[13px] st-muted">
                      {b.productCount} product{b.productCount !== 1 ? "s" : ""}
                      <span className="mx-2 text-[var(--line-2)]">·</span>
                      {b.totalSold} sold
                    </p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--line)] st-ink transition group-hover:bg-[var(--ink)] group-hover:text-white">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </StoreShell>
  );
}
