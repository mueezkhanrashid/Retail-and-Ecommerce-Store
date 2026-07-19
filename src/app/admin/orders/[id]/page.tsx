"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { toast } from "sonner";
import {
  ArrowLeft, Download, CreditCard, CheckCircle2, XCircle, Clock, Gift, User, Phone, Mail,
  MapPin, Truck, Wallet, Receipt, StickyNote, Copy,
} from "lucide-react";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassSelect } from "@/components/glass/glass-input";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { downloadInvoicePDF } from "@/lib/pdf";
import { apiPost } from "@/hooks/use-api";
import { OrderTimeline } from "@/components/admin/order-timeline";
import { FulfillmentPanel } from "@/components/admin/fulfillment-panel";

const statusVariant: Record<string, any> = { DELIVERED: "success", SHIPPED: "secondary", PROCESSING: "warning", PENDING: "muted", CONFIRMED: "default", CANCELLED: "destructive", RETURNED: "destructive" };
const payVariant: Record<string, any> = { PAID: "success", UNPAID: "warning", AWAITING_CONFIRMATION: "warning", CREDIT: "secondary", PARTIAL: "warning", REFUNDED: "muted" };
const payLabel: Record<string, string> = { AWAITING_CONFIRMATION: "AWAITING", CREDIT: "ON CREDIT" };
const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

export default function OrderDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  // The orders list already carries the full record; hydrate from it and fall
  // back to the single-order endpoint for direct/deep links.
  const { data: listRes } = useSWR("/api/orders");
  const fromList = (listRes?.data ?? []).find((o: any) => o.id === id);
  const { data: oneRes } = useSWR(!fromList && id ? `/api/orders/${id}` : null);
  const o = fromList ?? oneRes?.data;

  const { data: branchData } = useSWR("/api/branches");
  const branches = (branchData?.data ?? []).map((b: any) => ({ id: b.id, name: b.name }));

  const [status, setStatus] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { if (o?.status) setStatus(o.status); }, [o?.status]);

  function refresh() { mutate("/api/orders"); mutate(`/api/orders/${id}`); mutate("/api/dashboard"); }

  async function update() {
    setSaving(true);
    const res = await apiPost(`/api/orders/${id}`, { status }, "PATCH");
    setSaving(false);
    if (res) { toast.success("Order updated"); refresh(); }
  }
  async function markPaid() {
    setSaving(true);
    const res = await apiPost("/api/payments/mark-paid", { orderNumber: o.orderNumber, provider: o.paymentMethod || "MANUAL" });
    setSaving(false);
    if (res) { toast.success("Payment recorded"); refresh(); }
  }
  async function decidePayment(confirm: boolean) {
    setSaving(true);
    const res = await apiPost(`/api/orders/${id}`, confirm ? { confirmPayment: true } : { rejectPayment: true }, "PATCH");
    setSaving(false);
    if (res) { toast.success(confirm ? "Payment confirmed" : "Payment rejected"); refresh(); }
  }

  if (!o) {
    return (
      <div className="animate-fade-in space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  const items = o.items ?? [];
  const awaiting = o.paymentProof || o.paymentStatus === "AWAITING_CONFIRMATION";

  return (
    <div className="animate-fade-in">
      <button onClick={() => router.push("/admin/orders")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to orders
      </button>

      {/* Hero */}
      <GlassCard className="mb-4 overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-[hsl(var(--border))] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-6"><Receipt /></div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{o.orderNumber}</h1>
                <button onClick={() => { navigator.clipboard?.writeText(o.orderNumber); toast.success("Copied"); }} className="text-muted-foreground transition hover:text-primary" title="Copy order number"><Copy className="size-3.5" /></button>
              </div>
              <p className="text-sm text-muted-foreground">{formatDate(o.createdAt)} · <Badge variant="outline">{o.channel}</Badge></p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={payVariant[o.paymentStatus] ?? "muted"}>{payLabel[o.paymentStatus] ?? o.paymentStatus}</Badge>
            <Badge variant={statusVariant[o.status]}>{o.status}</Badge>
            {o.paymentStatus !== "PAID" && <GlassButton variant="success" size="sm" loading={saving} onClick={markPaid}><CreditCard className="size-4" /> Mark Paid</GlassButton>}
            <GlassButton variant="secondary" size="sm" onClick={() => downloadInvoicePDF({ invoiceNumber: `INV-${o.orderNumber}`, type: "SALES", createdAt: o.createdAt, customer: o.customer, order: { items }, subtotal: o.subtotal, discount: o.discount, tax: o.tax, total: o.total })}><Download className="size-4" /> Invoice PDF</GlassButton>
          </div>
        </div>
        <div className="p-5">
          <OrderTimeline status={o.status} size="lg" />
        </div>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Left: items + fulfillment */}
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Items</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 text-center font-semibold">Qty</th>
                    <th className="px-5 py-3 text-right font-semibold">Price</th>
                    <th className="px-5 py-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i: any) => (
                    <tr key={i.id} className="border-b border-[hsl(var(--border))] last:border-0">
                      <td className="px-5 py-3 font-medium">{i.name}</td>
                      <td className="px-5 py-3 text-center tabular-nums">{i.quantity}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{formatMoney(i.price ?? Math.round((i.total ?? 0) / (i.quantity || 1)))}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatMoney(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1.5 border-t border-[hsl(var(--border))] p-5 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatMoney(o.subtotal ?? o.total)}</span></div>
                {o.discount > 0 && <div className="flex justify-between text-success"><span>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</span><span className="tabular-nums">−{formatMoney(o.discount)}</span></div>}
                {o.tax > 0 && <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tabular-nums">{formatMoney(o.tax)}</span></div>}
                {o.shippingFee > 0 && <div className="flex justify-between text-muted-foreground"><span>Shipping</span><span className="tabular-nums">{formatMoney(o.shippingFee)}</span></div>}
                <div className="mt-1 flex justify-between border-t border-[hsl(var(--border))] pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums text-primary">{formatMoney(o.total)}</span></div>
              </div>
            </GlassCardContent>
          </GlassCard>

          {/* Manual-payment proof review */}
          {awaiting && (
            <GlassCard className="border-warning/30 bg-warning/[0.04]">
              <GlassCardContent className="p-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-warning"><Clock className="size-4" /> Payment awaiting confirmation</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-muted-foreground">Method:</span> <span className="font-medium">{o.paymentMethod}</span></div>
                  {o.paymentRef && <div><span className="text-muted-foreground">Ref:</span> <span className="font-medium">{o.paymentRef}</span></div>}
                </div>
                {o.paymentProof ? (
                  <a href={o.paymentProof} target="_blank" rel="noreferrer" className="mt-3 block">
                    <img src={o.paymentProof} alt="Payment proof" className="max-h-56 rounded-lg ring-1 ring-[hsl(var(--border))] transition hover:ring-primary/40" />
                    <span className="mt-1 inline-block text-xs text-primary hover:underline">Open full screenshot ↗</span>
                  </a>
                ) : <p className="mt-2 text-xs text-muted-foreground">No screenshot attached.</p>}
                {o.paymentStatus !== "PAID" && (
                  <div className="mt-3 flex gap-2">
                    <GlassButton size="sm" variant="success" loading={saving} onClick={() => decidePayment(true)}><CheckCircle2 className="size-4" /> Confirm payment</GlassButton>
                    <GlassButton size="sm" variant="ghost" loading={saving} onClick={() => decidePayment(false)}><XCircle className="size-4" /> Reject</GlassButton>
                  </div>
                )}
              </GlassCardContent>
            </GlassCard>
          )}

          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Truck className="size-4 text-primary" /><GlassCardTitle>Fulfillment</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              <FulfillmentPanel orderId={o.id} branches={branches} onChanged={refresh} />
            </GlassCardContent>
          </GlassCard>
        </div>

        {/* Right: customer, payment, notes, status control */}
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><User className="size-4 text-primary" /><GlassCardTitle className="text-base">Customer</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-2.5 text-sm">
              <p className="text-base font-semibold">{o.customer?.name ?? o.shippingName ?? "Guest"}</p>
              {(o.customer?.email) && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="size-3.5" /> {o.customer.email}</p>}
              {(o.customer?.phone || o.shippingPhone) && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-3.5" /> {o.customer?.phone || o.shippingPhone}</p>}
              {(o.shippingAddress || o.customer?.address) && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 size-3.5 shrink-0" /> {o.shippingAddress || o.customer?.address}{o.shippingCity ? `, ${o.shippingCity}` : ""}</p>}
              {o.customer?.id && <GlassButton variant="ghost" size="sm" className="mt-1 w-full" onClick={() => router.push(`/admin/customers/${o.customer.id}`)}>View customer profile</GlassButton>}
            </GlassCardContent>
          </GlassCard>

          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Wallet className="size-4 text-primary" /><GlassCardTitle className="text-base">Payment & Shipping</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Method</p><p className="font-medium">{o.paymentMethod ?? "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Payment</p><p className="font-medium">{payLabel[o.paymentStatus] ?? o.paymentStatus}</p></div>
              <div><p className="text-xs text-muted-foreground">Tracking</p><p className="font-medium">{o.trackingCode ?? "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Channel</p><p className="font-medium">{o.channel}</p></div>
            </GlassCardContent>
          </GlassCard>

          {o.isGift && (
            <GlassCard className="border-primary/25 bg-primary/[0.04]">
              <GlassCardContent className="p-4 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-medium text-primary"><Gift className="size-3.5" /> Gift order — hide prices on the slip</p>
                {o.giftMessage && <p className="mt-1 italic text-muted-foreground">“{o.giftMessage}”</p>}
              </GlassCardContent>
            </GlassCard>
          )}

          {o.deliveryInstructions && (
            <GlassCard>
              <GlassCardContent className="p-4 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><StickyNote className="size-3.5" /> Delivery instructions</p>
                <p className="mt-1">{o.deliveryInstructions}</p>
              </GlassCardContent>
            </GlassCard>
          )}

          <GlassCard>
            <GlassCardHeader><GlassCardTitle className="text-base">Update status</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-3">
              <GlassSelect value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </GlassSelect>
              <GlassButton className="w-full" loading={saving} onClick={update}>Save status</GlassButton>
            </GlassCardContent>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
