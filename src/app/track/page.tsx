"use client";

import * as React from "react";
import { Package, Search, CheckCircle2, Truck, Clock, XCircle, Download } from "lucide-react";
import { downloadOrderESlip } from "@/lib/pdf";
import { StoreNavbar } from "@/components/storefront/store-navbar";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate, cn } from "@/lib/utils";

const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];
const statusVariant: Record<string, any> = { DELIVERED: "success", SHIPPED: "secondary", PROCESSING: "warning", PENDING: "muted", CONFIRMED: "default", CANCELLED: "destructive", RETURNED: "destructive" };

export default function TrackPage() {
  const [code, setCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [order, setOrder] = React.useState<any>(null);
  const [error, setError] = React.useState("");

  async function track(e?: React.FormEvent) {
    e?.preventDefault();
    if (!code.trim()) return;
    setLoading(true); setError(""); setOrder(null);
    try {
      const res = await fetch(`/api/track?code=${encodeURIComponent(code.trim())}`);
      const json = await res.json();
      if (json.ok) setOrder(json.data);
      else setError(json.error);
    } catch { setError("Network error"); }
    setLoading(false);
  }

  const currentStep = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="storefront min-h-screen"><StoreNavbar /><span id="main-content" tabIndex={-1} className="sr-only">Main content</span>
      <div className="container relative z-10 py-12">
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 text-center">
            <h1 className="text-3xl font-bold tracking-tight">Track Your Order</h1>
            <p className="mt-2 text-muted-foreground">Enter your order number (ORD-XXXX) or tracking code (TRKXXXXXX)</p>
          </div>

          <GlassCard level={3} className="p-6">
            <form onSubmit={track} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1"><GlassInput label="Order number / Tracking code" icon={<Search />} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ORD-1001 or TRK123456" /></div>
              <GlassButton type="submit" loading={loading} size="lg">Track</GlassButton>
            </form>
          </GlassCard>

          {error && <GlassCard className="mt-4 p-6 text-center text-sm text-destructive">{error}</GlassCard>}

          {order && (
            <GlassCard className="mt-6 p-6 animate-fade-in">
              <div className="flex items-center justify-between">
                <div><p className="font-semibold">{order.orderNumber}</p><p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p></div>
                <Badge variant={statusVariant[order.status]}>{order.status}</Badge>
              </div>

              {order.status === "CANCELLED" ? (
                <div className="mt-6 flex items-center gap-2 rounded-xl bg-destructive/10 p-4 text-destructive"><XCircle className="size-5" /> This order was cancelled.</div>
              ) : (
                <div className="mt-8">
                  <div className="relative flex justify-between">
                    <div className="absolute left-0 right-0 top-4 h-0.5 bg-white/10" />
                    <div className="absolute left-0 top-4 h-0.5 bg-primary transition-all" style={{ width: `${Math.max(0, (currentStep / (STEPS.length - 1)) * 100)}%` }} />
                    {STEPS.map((s, i) => (
                      <div key={s} className="relative z-10 flex flex-col items-center gap-2">
                        <span className={cn("grid size-9 place-items-center rounded-full border-2 transition", i <= currentStep ? "border-primary bg-primary text-primary-foreground" : "border-white/20 bg-background text-muted-foreground")}>
                          {i < currentStep ? <CheckCircle2 className="size-4" /> : i === currentStep ? <Truck className="size-4" /> : <Clock className="size-4" />}
                        </span>
                        <span className={cn("text-[10px] sm:text-xs", i <= currentStep ? "text-foreground" : "text-muted-foreground")}>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
                <div className="glass-1 rounded-xl p-3"><p className="text-muted-foreground">Total</p><p className="font-semibold">{formatMoney(order.total)}</p></div>
                <div className="glass-1 rounded-xl p-3"><p className="text-muted-foreground">Payment</p><p className="font-semibold">{order.paymentStatus}</p></div>
                <div className="glass-1 rounded-xl p-3"><p className="text-muted-foreground">Tracking</p><p className="font-semibold">{order.trackingCode}</p></div>
                <div className="glass-1 rounded-xl p-3"><p className="text-muted-foreground">Destination</p><p className="font-semibold">{order.shippingCity ?? "—"}</p></div>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-sm font-medium">Items</p>
                <div className="space-y-1">
                  {order.items.map((it: any, i: number) => <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground"><Package className="size-3.5" /> {it.quantity}× {it.name}</div>)}
                </div>
              </div>

              <GlassButton variant="secondary" className="mt-6 w-full" onClick={() => downloadOrderESlip(order)}>
                <Download className="size-4" /> Download E-Slip (PDF)
              </GlassButton>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
