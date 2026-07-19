"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { Wallet, ArrowLeft, Gift, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { Skeleton, EmptyState, Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

export default function WalletPage() {
  const { status } = useSession();
  const router = useRouter();
  const { data, isLoading } = useSWR(status === "authenticated" ? "/api/account/wallet" : null);
  const [code, setCode] = React.useState("");
  const [redeeming, setRedeeming] = React.useState(false);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  const balance = data?.data?.balance ?? 0;
  const txns = data?.data?.transactions ?? [];

  async function redeem() {
    if (!code.trim()) return;
    setRedeeming(true);
    const res = await apiPost("/api/account/wallet/redeem", { code: code.trim() });
    setRedeeming(false);
    if (res) { toast.success(`${formatMoney(res.credited)} added to your wallet!`); setCode(""); mutate("/api/account/wallet"); }
  }

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 max-w-3xl py-8">
        <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> My Account</Link>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">My <span className="text-gradient">Wallet</span></h1>

        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            {/* Balance card */}
            <GlassCard level={3} className="relative overflow-hidden p-6">
              <div className="absolute -right-8 -top-8 size-32 rounded-full bg-primary/20 blur-2xl" />
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Wallet className="size-4 text-primary" /> Store credit balance</p>
              {isLoading ? <Skeleton className="mt-2 h-10 w-40" /> : <p className="mt-1 text-4xl font-bold text-gradient tabular-nums">{formatMoney(balance)}</p>}
              <p className="mt-2 text-xs text-muted-foreground">Use your balance at checkout — it's applied automatically when you opt in.</p>
            </GlassCard>

            {/* Transactions */}
            <GlassCard className="p-6">
              <h2 className="mb-4 text-lg font-semibold">Transaction History</h2>
              {isLoading ? <Skeleton className="h-32" /> : txns.length === 0 ? (
                <EmptyState icon={<Wallet />} title="No transactions yet" description="Redeem a gift card or earn credit from refunds to get started." />
              ) : (
                <div className="space-y-2">
                  {txns.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg glass-1 p-3">
                      <div className="flex items-center gap-3">
                        {t.amount >= 0 ? <ArrowDownCircle className="size-5 text-emerald-400" /> : <ArrowUpCircle className="size-5 text-muted-foreground" />}
                        <div>
                          <p className="text-sm font-medium">{t.reason || t.type.replace(/_/g, " ")}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(t.createdAt)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-semibold tabular-nums ${t.amount >= 0 ? "text-emerald-400" : "text-foreground"}`}>{t.amount >= 0 ? "+" : "−"}{formatMoney(Math.abs(t.amount))}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">Bal {formatMoney(t.balance)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Redeem gift card */}
          <GlassCard level={3} className="h-fit p-6">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><Gift className="size-4 text-primary" /> Redeem a Gift Card</h3>
            <div className="space-y-3">
              <GlassInput placeholder="GIFT-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") redeem(); }} />
              <GlassButton className="w-full" loading={redeeming} onClick={redeem} disabled={!code.trim()}><Gift className="size-4" /> Add to Wallet</GlassButton>
              <p className="text-[11px] text-muted-foreground">The full gift-card value is added to your store credit and never expires once redeemed.</p>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
