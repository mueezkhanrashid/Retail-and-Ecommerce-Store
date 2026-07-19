"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import { Gift, ArrowLeft, Copy, Share2, Users, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Skeleton, EmptyState, Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";

const statusVariant: Record<string, any> = { PENDING: "warning", QUALIFIED: "secondary", REWARDED: "success" };

export default function ReferralsPage() {
  const { status } = useSession();
  const router = useRouter();
  const { data, isLoading } = useSWR(status === "authenticated" ? "/api/account/referrals" : null);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  const d = data?.data;
  const code = d?.code;
  const referrals = d?.referrals ?? [];
  const shareUrl = typeof window !== "undefined" && code ? `${window.location.origin}/register?ref=${code}` : "";

  function copy(text: string) { navigator.clipboard?.writeText(text); toast.success("Copied to clipboard"); }

  async function share() {
    if (navigator.share && shareUrl) {
      try { await navigator.share({ title: "Join me on OmniRetail", text: `Sign up with my code ${code} and we both get store credit!`, url: shareUrl }); }
      catch { /* cancelled */ }
    } else { copy(shareUrl); }
  }

  const referrerReward = d?.rewardAmounts?.referrer ?? 0;
  const refereeReward = d?.rewardAmounts?.referee ?? 0;

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 max-w-3xl py-8">
        <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> My Account</Link>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">Refer &amp; <span className="text-gradient">Earn</span></h1>

        {isLoading ? <Skeleton className="h-40" /> : (
          <div className="space-y-6">
            {/* Hero / how it works */}
            <GlassCard level={3} className="relative overflow-hidden p-6">
              <div className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/20 blur-3xl" />
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary"><Gift className="size-6" /></span>
                <div>
                  <p className="text-lg font-bold">Give {formatMoney(refereeReward)}, get {formatMoney(referrerReward)}</p>
                  <p className="text-sm text-muted-foreground">Your friend gets {formatMoney(refereeReward)} off their first order — you get {formatMoney(referrerReward)} store credit when they buy.</p>
                </div>
              </div>

              {/* Code + share */}
              <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="mb-2 text-xs text-muted-foreground">Your referral code</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-white/5 px-4 py-2 font-mono text-xl font-bold tracking-widest text-gradient">{code || "—"}</span>
                  <GlassButton size="sm" variant="secondary" onClick={() => copy(code || "")}><Copy className="size-3.5" /> Copy code</GlassButton>
                  <GlassButton size="sm" onClick={share}><Share2 className="size-3.5" /> Share link</GlassButton>
                </div>
                {shareUrl && (
                  <div className="mt-3 flex items-center gap-2">
                    <input readOnly value={shareUrl} className="glass-input-surface h-9 flex-1 rounded-lg px-3 text-xs outline-none" onFocus={(e) => e.currentTarget.select()} />
                    <GlassButton size="sm" variant="ghost" onClick={() => copy(shareUrl)}><Copy className="size-3.5" /></GlassButton>
                  </div>
                )}
              </div>
            </GlassCard>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
              <GlassCard className="p-4 text-center"><Users className="mx-auto mb-1 size-5 text-primary" /><p className="text-2xl font-bold tabular-nums">{referrals.length}</p><p className="text-xs text-muted-foreground">Invited</p></GlassCard>
              <GlassCard className="p-4 text-center"><CheckCircle2 className="mx-auto mb-1 size-5 text-emerald-400" /><p className="text-2xl font-bold tabular-nums">{d?.rewarded ?? 0}</p><p className="text-xs text-muted-foreground">Rewarded</p></GlassCard>
              <GlassCard className="p-4 text-center"><Gift className="mx-auto mb-1 size-5 text-primary" /><p className="text-2xl font-bold text-gradient tabular-nums">{formatMoney(d?.totalEarned ?? 0)}</p><p className="text-xs text-muted-foreground">Earned</p></GlassCard>
            </div>

            {/* Referral list */}
            <GlassCard className="p-6">
              <h2 className="mb-4 text-lg font-semibold">Your Invites</h2>
              {referrals.length === 0 ? (
                <EmptyState icon={<Users />} title="No invites yet" description="Share your code with friends — you'll both be rewarded when they place their first order." />
              ) : (
                <div className="space-y-2">
                  {referrals.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg glass-1 p-3">
                      <div className="flex items-center gap-3">
                        {r.status === "REWARDED" ? <CheckCircle2 className="size-5 text-emerald-400" /> : <Clock className="size-5 text-muted-foreground" />}
                        <div>
                          <p className="text-sm font-medium">{r.name}</p>
                          <p className="text-xs text-muted-foreground">Joined {formatDate(r.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.status === "REWARDED" && r.reward > 0 && <span className="text-sm font-semibold text-emerald-400 tabular-nums">+{formatMoney(r.reward)}</span>}
                        <Badge variant={statusVariant[r.status] ?? "muted"}>{r.status === "PENDING" ? "Awaiting first order" : r.status}</Badge>
                      </div>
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
