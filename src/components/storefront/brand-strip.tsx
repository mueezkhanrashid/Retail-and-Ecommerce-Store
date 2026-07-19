"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { Store, ChevronRight, Package } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";
import { Skeleton } from "@/components/ui/primitives";

/**
 * "Company stores" strip — a directory of brands whose full storefront a customer
 * can visit at /brand/[slug].
 */
export function BrandStrip() {
  const { data, isLoading } = useSWR("/api/brands");
  const brands = (data?.data ?? []) as any[];

  if (!isLoading && brands.length === 0) return null;

  return (
    <section className="container py-14">
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <span className="eyebrow"><Store className="size-3.5" /> Company stores</span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Shop by brand</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Visit a company's store and explore their full range</p>
        </div>
        <Link href="/brands" className="link-underline hidden shrink-0 items-center gap-1 text-sm font-medium text-primary sm:flex">
          All brands <ChevronRight className="size-4" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : (
        <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {brands.slice(0, 6).map((b) => (
            <Link key={b.slug} href={`/brand/${b.slug}`}>
              <GlassCard className="group card-lift flex h-full flex-col overflow-hidden">
                <div className="relative aspect-[4/3] overflow-hidden bg-white/5">
                  {b.image ? (
                    <img src={b.image} alt={b.name} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="grid size-full place-items-center"><Package className="size-8 text-muted-foreground" /></div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
                </div>
                <div className="relative flex flex-1 flex-col p-3 pt-6">
                  <span className="brand-badge absolute -top-5 left-3 size-10 text-sm font-bold">
                    {b.logo ? <img src={b.logo} alt="" className="size-6 object-contain" /> : b.name[0]}
                  </span>
                  <p className="truncate text-sm font-semibold">{b.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{b.productCount} product{b.productCount !== 1 ? "s" : ""}</p>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
