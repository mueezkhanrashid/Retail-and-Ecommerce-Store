"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { Award, ArrowLeft, Star, Gift, Truck, Percent, Sparkles, Crown } from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Skeleton, EmptyState, Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const tierColor: Record<string, string> = { BRONZE: "text-amber-600", SILVER: "text-slate-300", GOLD: "text-yellow-400", PLATINUM: "text-cyan-300" };
const rewardIcon: Record<string, any> = { STORE_CREDIT: Gift, DISCOUNT_PERCENT: Percent, FREE_SHIPPING: Truck };

export default function LoyaltyPage() {
  const { status } = useSession();
  const router = useRouter();
  const { data, isLoading } = useSWR(status === "authenticated" ? "/api/account/loyalty" : null);
  const [redeeming, setRedeeming] = React.useState<string | null>(null);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  const d = data?.data;
  const points = d?.points ?? 0;
  const tier = d?.tier ?? "BRONZE";
  const progress = d?.progress;
  const rewards = d?.rewards ?? [];
  const txns = d?.transactions ?? [];

  const pct = progress?.nextMin ? Math.min(100, Math.round(((points - progress.currentMin) / (progress.nextMin - progress.currentMin)) * 100)) : 100;

  async function redeem(reward: any) {
    if (points < reward.pointsCost) { toast.error("Not enough points"); return; }
    setRedeeming(reward.id);
    const res = await apiPost("/api/account/loyalty/redeem", { rewardId: reward.id });
    setRedeeming(null);
    if (res) {
      if (res.couponCode) toast.success(`Reward unlocked! Use code ${res.couponCode} at checkout.`);
      else toast.success("Store credit added to your wallet!");
      mutate("/api/account/loyalty");
      mutate("/api/account/wallet");
    }
  }

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-8">
        <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> My Account</Link>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">Loyalty <span className="text-gradient">Rewards</span></h1>

        {isLoading ? <Skeleton className="h-40" /> : (
          <div className="space-y-6">
            {/* Tier + progress */}
            <GlassCard level={3} className="relative overflow-hidden p-6">
              <div className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/20 blur-3xl" />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Your tier</p>
                  <p className={`flex items-center gap-2 text-3xl font-bold ${tierColor[tier]}`}><Crown className="size-7" /> {tier}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Available points</p>
                  <p className="text-3xl font-bold text-gradient tabular-nums">{points.toLocaleString()}</p>
                </div>
              </div>
              {progress?.next ? (
                <div className="mt-5">
                  <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                    <span>{tier}</span>
                    <span>{progress.pointsToNext.toLocaleString()} pts to {progress.next}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ) : (
                <p className="mt-4 flex items-center gap-1.5 text-sm text-cyan-300"><Sparkles className="size-4" /> You've reached the highest tier — enjoy the perks!</p>
              )}
              <div className="mt-4 flex gap-4 text-sm text-muted-foreground">
                <span>Store credit: <strong className="text-foreground">{formatMoney(d?.storeCredit ?? 0)}</strong></span>
                <span>Lifetime spend: <strong className="text-foreground">{formatMoney(d?.totalSpent ?? 0)}</strong></span>
              </div>
            </GlassCard>

            {/* Redeemable rewards */}
            <div>
              <h2 className="mb-3 text-xl font-bold">Redeem Your Points</h2>
              {rewards.length === 0 ? (
                <GlassCard className="p-6 text-sm text-muted-foreground">No rewards available right now — check back soon!</GlassCard>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {rewards.map((r: any) => {
                    const Icon = rewardIcon[r.type] ?? Gift;
                    const affordable = points >= r.pointsCost;
                    return (
                      <GlassCard key={r.id} className="flex flex-col p-5">
                        <span className="mb-2 grid size-10 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="size-5" /></span>
                        <h3 className="font-semibold">{r.name}</h3>
                        {r.description && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{r.description}</p>}
                        <div className="mt-2 flex items-center gap-2">
                          <Badge variant="secondary"><Star className="mr-1 size-3" />{r.pointsCost.toLocaleString()} pts</Badge>
                          {r.minTier !== "BRONZE" && <Badge variant="muted">{r.minTier}+</Badge>}
                        </div>
                        <GlassButton size="sm" className="mt-4" disabled={!affordable} loading={redeeming === r.id} onClick={() => redeem(r)}>
                          {affordable ? "Redeem" : `Need ${(r.pointsCost - points).toLocaleString()} more`}
                        </GlassButton>
                      </GlassCard>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Points history */}
            <GlassCard className="p-6">
              <h2 className="mb-4 text-lg font-semibold">Points History</h2>
              {txns.length === 0 ? (
                <EmptyState icon={<Award />} title="No activity yet" description="Earn points on every order you place." />
              ) : (
                <div className="space-y-2">
                  {txns.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg glass-1 p-3">
                      <div>
                        <p className="text-sm font-medium">{t.reason || t.type}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(t.createdAt)}</p>
                      </div>
                      <span className={`text-sm font-semibold tabular-nums ${t.points >= 0 ? "text-emerald-400" : "text-muted-foreground"}`}>{t.points >= 0 ? "+" : ""}{t.points.toLocaleString()} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
}
