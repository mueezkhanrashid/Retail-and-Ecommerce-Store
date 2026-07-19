"use client";

import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeft, Sparkles, ShoppingBag, Wallet, Package, Tag, Calendar, TrendingUp, Award, Star, Trophy,
} from "lucide-react";
import { StoreShell } from "@/components/storefront/store-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { EmptyState } from "@/components/ui/primitives";
import { useCurrency } from "@/components/currency-provider";

const ACCENT: Record<string, string> = {
  primary: "text-primary", secondary: "text-secondary", success: "text-success", warning: "text-warning",
};

function StatTile({ icon: Icon, label, value, sub, accent = "primary" }: { icon: any; label: string; value: React.ReactNode; sub?: string; accent?: string }) {
  return (
    <GlassCard className="relative overflow-hidden p-5">
      <Icon className={`size-5 ${ACCENT[accent] ?? ACCENT.primary}`} />
      <p className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{value}</p>
      <p className="text-sm font-medium">{label}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </GlassCard>
  );
}

export default function InsightsPage() {
  const { money } = useCurrency();
  const { data, isLoading } = useSWR("/api/account/insights");
  const d = data?.data;
  const s = d?.stats;

  return (
    <StoreShell>
      <div className="container py-8">
        <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> My Account</Link>

        {isLoading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <GlassCard key={i} className="h-32 animate-pulse" />)}</div>
        ) : !d || !d.hasData ? (
          <EmptyState
            icon={<Sparkles />}
            title="Your insights are on the way"
            description="Place your first order and we'll put together your personal shopping wrapped."
            action={<Link href="/shop"><GlassButton><ShoppingBag className="size-4" /> Start shopping</GlassButton></Link>}
          />
        ) : (
          <>
            {/* Hero */}
            <div className="relative mt-2 overflow-hidden rounded-3xl bg-gradient-to-br from-primary/20 via-secondary/10 to-transparent p-8 ring-1 ring-white/10">
              <div className="blob left-1/4 top-0 size-56 bg-primary/25" />
              <div className="relative">
                <span className="chip mb-3"><Sparkles className="size-3.5 text-primary" /> {d.year} Wrapped</span>
                <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
                  {d.name.split(" ")[0]}, here's your <span className="text-gradient">{d.year} in shopping</span>
                </h1>
                <p className="mt-3 inline-flex items-center gap-2 rounded-full glass-2 px-4 py-2 text-sm">
                  <Trophy className="size-4 text-warning" /> You're a <b>{d.personality}</b>
                </p>
              </div>
            </div>

            {/* Stat tiles */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatTile icon={Wallet} label="Total spent" value={money(s.totalSpent)} sub={`${money(s.avgOrder)} per order on average`} accent="primary" />
              <StatTile icon={ShoppingBag} label="Orders placed" value={s.orderCount} sub={`${s.itemsBought} items in total`} accent="secondary" />
              {s.totalSaved > 0 && <StatTile icon={Tag} label="Money saved" value={money(s.totalSaved)} sub="through discounts & promos" accent="success" />}
              {s.favCategory && <StatTile icon={Package} label="Favourite category" value={<span className="text-xl">{s.favCategory}</span>} sub="what you loved most" accent="secondary" />}
              {s.busiestMonth && <StatTile icon={Calendar} label="Busiest month" value={<span className="text-xl">{s.busiestMonth}</span>} sub="you shopped the most then" accent="warning" />}
              <StatTile icon={TrendingUp} label="Shopper ranking" value={`Top ${s.topPercent}%`} sub={`you're ahead of ${Math.max(0, s.percentile - 1)}% of shoppers`} accent="primary" />
            </div>

            {/* Top product + membership */}
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {s.topProduct && (
                <GlassCard className="p-6">
                  <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Star className="size-4 text-warning" /> Your #1 purchase</p>
                  <p className="mt-2 text-2xl font-bold">{s.topProduct.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{s.topProduct.qty} bought · {money(s.topProduct.spent)} spent</p>
                </GlassCard>
              )}
              <GlassCard className="p-6">
                <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Award className="size-4 text-primary" /> Membership</p>
                <p className="mt-2 text-2xl font-bold">{d.membershipLevel} member</p>
                <p className="mt-1 text-sm text-muted-foreground">{d.loyaltyPoints.toLocaleString()} loyalty points · since {new Date(d.memberSince).getFullYear()}</p>
                <div className="mt-4 flex gap-2">
                  <Link href="/account/loyalty"><GlassButton size="sm" variant="secondary"><Star className="size-4" /> Rewards</GlassButton></Link>
                  <Link href="/shop"><GlassButton size="sm"><ShoppingBag className="size-4" /> Keep shopping</GlassButton></Link>
                </div>
              </GlassCard>
            </div>

            <p className="mt-6 text-center text-xs text-muted-foreground">Thanks for shopping with us this year!</p>
          </>
        )}
      </div>
    </StoreShell>
  );
}
