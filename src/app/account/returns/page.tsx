"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import { RotateCcw, Package, ArrowLeft, Plus } from "lucide-react";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

const statusVariant: Record<string, any> = { REQUESTED: "warning", APPROVED: "secondary", REJECTED: "destructive", COMPLETED: "success" };
const reasonLabel: Record<string, string> = {
  DEFECTIVE: "Defective", DAMAGED_SHIPPING: "Damaged in shipping", WRONG_ITEM: "Wrong item",
  NOT_AS_DESCRIBED: "Not as described", SIZE_FIT: "Size / fit", CHANGED_MIND: "Changed mind", OTHER: "Other",
};

export default function AccountReturnsPage() {
  const { status } = useSession();
  const router = useRouter();
  const { t } = useI18n();
  const { data, isLoading } = useSWR(status === "authenticated" ? "/api/account/returns" : null);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  const returns = data?.data ?? [];

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/account" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" /> {t("nav.account", "My Account")}
            </Link>
            <h1 className="text-3xl font-bold tracking-tight">{t("returns.title", "My Returns")}</h1>
          </div>
          <Link href="/account/returns/new">
            <GlassButton><Plus className="size-4" /> {t("returns.request", "Request a Return")}</GlassButton>
          </Link>
        </div>

        <p className="mb-4 text-sm text-muted-foreground">{t("returns.windowNote", "Returns accepted within 14 days of delivery.")}</p>

        <GlassCard className="p-6">
          {isLoading ? (
            <Skeleton className="h-40" />
          ) : returns.length === 0 ? (
            <EmptyState
              icon={<RotateCcw />}
              title={t("returns.none", "No return requests yet")}
              description={t("returns.windowNote", "Returns accepted within 14 days of delivery.")}
              action={<Link href="/account/returns/new"><GlassButton><Plus className="size-4" /> {t("returns.request", "Request a Return")}</GlassButton></Link>}
            />
          ) : (
            <div className="space-y-3">
              {returns.map((r: any) => (
                <div key={r.id} className="glass-1 rounded-xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{r.rmaNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.createdAt)} · {t("nav.myOrders", "Order")} {r.order?.orderNumber ?? "—"} · {reasonLabel[r.reason] ?? r.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.refundAmount > 0 && <span className="text-sm font-semibold tabular-nums">{formatMoney(r.refundAmount)}</span>}
                      <Badge variant={statusVariant[r.status] ?? "muted"}>{r.status}</Badge>
                    </div>
                  </div>
                  {r.items?.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {r.items.map((it: any) => (
                        <li key={it.id} className="flex items-center gap-2">
                          <Package className="size-3.5 shrink-0" /> {it.name} <span className="text-xs">× {it.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.comment && <p className="mt-2 text-xs text-muted-foreground italic">“{r.comment}”</p>}
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
