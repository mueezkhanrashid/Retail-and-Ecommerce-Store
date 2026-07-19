"use client";

import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import { ArrowLeft, Package, Send } from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea, GlassSelect } from "@/components/glass/glass-input";
import { EmptyState, Skeleton, Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";
import { useI18n } from "@/components/i18n-provider";
import { RETURN_REASONS } from "@/config/i18n";

const RESOLUTIONS = [
  { value: "REFUND", key: "returns.refund", label: "Refund" },
  { value: "EXCHANGE", key: "returns.exchange", label: "Exchange" },
  { value: "STORE_CREDIT", key: "returns.storeCredit", label: "Store credit" },
];

export default function NewReturnPage() {
  const { status } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const { t, lang } = useI18n();
  const preselectOrder = params.get("order") || "";

  const { data, isLoading } = useSWR(status === "authenticated" ? "/api/account/returns/eligible" : null);
  const orders: any[] = data?.data ?? [];

  const [orderId, setOrderId] = React.useState("");
  const [qty, setQty] = React.useState<Record<string, number>>({});
  const [reason, setReason] = React.useState("");
  const [resolution, setResolution] = React.useState("REFUND");
  const [comment, setComment] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => { if (status === "unauthenticated") router.replace("/login"); }, [status, router]);

  // Preselect the first returnable order (or one from ?order=).
  React.useEffect(() => {
    if (orderId || !orders.length) return;
    const byParam = orders.find((o) => o.id === preselectOrder && o.returnable);
    const firstReturnable = orders.find((o) => o.returnable);
    if (byParam) setOrderId(byParam.id);
    else if (firstReturnable) setOrderId(firstReturnable.id);
  }, [orders, preselectOrder, orderId]);

  const order = orders.find((o) => o.id === orderId);
  const items: any[] = (order?.items ?? []).filter((it: any) => it.returnableQty > 0);
  const selectedItems = items.filter((it) => (qty[it.orderItemId] ?? 0) > 0);
  const estRefund = selectedItems.reduce((s, it) => s + it.unitPrice * (qty[it.orderItemId] ?? 0), 0);

  function setItemQty(id: string, v: number, max: number) {
    setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(max, v)) }));
  }

  async function submit() {
    if (!order) return;
    if (!reason) { toast.error(t("returns.reason", "Reason") + " ?"); return; }
    const chosen = selectedItems.map((it) => ({ orderItemId: it.orderItemId, quantity: qty[it.orderItemId] }));
    if (!chosen.length) { toast.error(t("returns.selectItems", "Select items to return")); return; }
    setSubmitting(true);
    const res = await apiPost("/api/account/returns", {
      orderId: order.id, reason, resolution, comment: comment || undefined,
      contactPhone: phone || undefined, items: chosen,
    });
    setSubmitting(false);
    if (res) {
      toast.success(`${res.rmaNumber} — request submitted`);
      router.push("/account/returns");
    }
  }

  const returnableOrders = orders.filter((o) => o.returnable);

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 max-w-3xl py-8">
        <Link href="/account/returns" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {t("returns.title", "My Returns")}
        </Link>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">{t("returns.newTitle", "Request a Return / Exchange")}</h1>

        {isLoading ? (
          <Skeleton className="h-64" />
        ) : returnableOrders.length === 0 ? (
          <GlassCard className="p-6">
            <EmptyState
              icon={<Package />}
              title={t("returns.noEligible", "No orders are eligible for return right now.")}
              description={t("returns.windowNote", "Returns accepted within 14 days of delivery.")}
              action={<Link href="/account"><GlassButton variant="secondary">{t("nav.myOrders", "My Orders")}</GlassButton></Link>}
            />
          </GlassCard>
        ) : (
          <div className="space-y-5">
            {/* Order selection */}
            <GlassCard className="p-5">
              <label className="mb-2 block text-sm font-medium">{t("returns.selectOrder", "Select an order")}</label>
              <GlassSelect value={orderId} onChange={(e) => { setOrderId(e.target.value); setQty({}); }}>
                {returnableOrders.map((o) => (
                  <option key={o.id} value={o.id}>{o.orderNumber} · {formatDate(o.createdAt)} · {formatMoney(o.total)}</option>
                ))}
              </GlassSelect>
            </GlassCard>

            {/* Item selection */}
            {order && (
              <GlassCard className="p-5">
                <h2 className="mb-3 text-sm font-medium">{t("returns.selectItems", "Select items to return")}</h2>
                <div className="space-y-2">
                  {items.map((it) => {
                    const q = qty[it.orderItemId] ?? 0;
                    return (
                      <div key={it.orderItemId} className="flex flex-wrap items-center gap-3 rounded-lg glass-1 p-3">
                        <input
                          type="checkbox"
                          checked={q > 0}
                          onChange={(e) => setItemQty(it.orderItemId, e.target.checked ? 1 : 0, it.returnableQty)}
                          className="size-4 accent-primary"
                          aria-label={`Select ${it.name}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{it.name}</p>
                          <p className="text-xs text-muted-foreground">{formatMoney(it.unitPrice)} · {t("returns.qty", "Qty")}: {it.returnableQty} returnable</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{t("returns.qty", "Qty")}</span>
                          <input
                            type="number"
                            min={0}
                            max={it.returnableQty}
                            value={q}
                            onChange={(e) => setItemQty(it.orderItemId, parseInt(e.target.value || "0", 10), it.returnableQty)}
                            className="glass-input-surface h-9 w-16 rounded-lg px-2 text-center text-sm outline-none focus:ring-2 focus:ring-primary/30"
                            disabled={q === 0}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {items.length === 0 && <p className="text-sm text-muted-foreground">All items in this order have already been returned.</p>}
                </div>
              </GlassCard>
            )}

            {/* Reason + resolution */}
            {order && items.length > 0 && (
              <GlassCard className="space-y-4 p-5">
                <div>
                  <label className="mb-2 block text-sm font-medium">{t("returns.reason", "Reason")}</label>
                  <GlassSelect value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option value="">— {t("returns.reason", "Reason")} —</option>
                    {RETURN_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>{lang === "ur" ? r.ur : r.en}</option>
                    ))}
                  </GlassSelect>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium">{t("returns.resolution", "Preferred resolution")}</label>
                  <div className="flex flex-wrap gap-2">
                    {RESOLUTIONS.map((r) => (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setResolution(r.value)}
                        className={`rounded-lg px-4 py-2 text-sm transition ${resolution === r.value ? "bg-primary text-primary-foreground" : "glass-1 hover:bg-white/10"}`}
                      >
                        {t(r.key, r.label)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium">{t("returns.comment", "Additional details (optional)")}</label>
                  <GlassTextarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium">Contact phone (optional)</label>
                  <GlassInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div>
                    <span className="text-sm text-muted-foreground">{t("returns.refund", "Estimated refund")}: </span>
                    <span className="text-lg font-bold text-gradient tabular-nums">{formatMoney(estRefund)}</span>
                  </div>
                  <GlassButton onClick={submit} loading={submitting} disabled={selectedItems.length === 0 || !reason}>
                    <Send className="size-4" /> {t("returns.submit", "Submit request")}
                  </GlassButton>
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
