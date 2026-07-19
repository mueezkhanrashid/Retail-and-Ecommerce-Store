"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Truck, Package, Plus, Check } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";

const shipStatusVariant: Record<string, any> = { PENDING: "muted", SHIPPED: "secondary", DELIVERED: "success", CANCELLED: "destructive" };

/**
 * Split-fulfillment panel for an order. Lets staff create multiple shipments
 * (each from a branch) covering part of the order, and advance each shipment's
 * status. Order status/fulfillment is derived server-side.
 */
export function FulfillmentPanel({ orderId, branches, onChanged }: { orderId: string; branches?: { id: string; name: string }[]; onChanged?: () => void }) {
  const key = `/api/orders/${orderId}/shipments`;
  const { data } = useSWR(orderId ? key : null);
  const state = data?.data;
  const items: any[] = state?.items ?? [];
  const shipments: any[] = state?.shipments ?? [];

  const [qty, setQty] = React.useState<Record<string, number>>({});
  const [branchId, setBranchId] = React.useState("");
  const [carrier, setCarrier] = React.useState("");
  const [tracking, setTracking] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);

  const shippable = items.filter((i) => i.remainingQty > 0);
  const chosen = shippable.filter((i) => (qty[i.orderItemId] ?? 0) > 0);

  function refresh() { mutate(key); onChanged?.(); }

  async function createShipment() {
    const list = chosen.map((i) => ({ orderItemId: i.orderItemId, quantity: qty[i.orderItemId] }));
    if (!list.length) { toast.error("Select at least one item to ship"); return; }
    setCreating(true);
    const res = await apiPost(key, { items: list, branchId: branchId || undefined, carrier: carrier || undefined, trackingCode: tracking || undefined });
    setCreating(false);
    if (res) { toast.success(`Shipment ${res.shipmentNumber} created`); setQty({}); setCarrier(""); setTracking(""); refresh(); }
  }

  async function setShipmentStatus(id: string, status: string) {
    setBusy(id);
    const res = await apiPost(`/api/shipments/${id}`, { status }, "PATCH");
    setBusy(null);
    if (res) { toast.success(`Shipment ${status.toLowerCase()}`); refresh(); }
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/10 p-3">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-2 text-sm font-semibold"><Truck className="size-4 text-primary" /> Fulfillment</h4>
        {state?.fulfillmentStatus && <Badge variant={state.fulfillmentStatus === "FULFILLED" ? "success" : state.fulfillmentStatus === "PARTIAL" ? "warning" : "muted"}>{state.fulfillmentStatus}</Badge>}
      </div>

      {/* Existing shipments */}
      {shipments.length > 0 && (
        <div className="space-y-2">
          {shipments.map((s) => (
            <div key={s.id} className="rounded-lg glass-1 p-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{s.shipmentNumber}</span>
                <Badge variant={shipStatusVariant[s.status] ?? "muted"}>{s.status}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {s.items.reduce((a: number, x: any) => a + x.quantity, 0)} item(s){s.carrier ? ` · ${s.carrier}` : ""}{s.trackingCode ? ` · ${s.trackingCode}` : ""}
              </p>
              {s.status !== "CANCELLED" && s.status !== "DELIVERED" && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {s.status === "PENDING" && <GlassButton size="sm" variant="secondary" loading={busy === s.id} onClick={() => setShipmentStatus(s.id, "SHIPPED")}><Truck className="size-3.5" /> Mark shipped</GlassButton>}
                  {s.status === "SHIPPED" && <GlassButton size="sm" variant="success" loading={busy === s.id} onClick={() => setShipmentStatus(s.id, "DELIVERED")}><Check className="size-3.5" /> Mark delivered</GlassButton>}
                  <GlassButton size="sm" variant="ghost" className="text-destructive" loading={busy === s.id} onClick={() => setShipmentStatus(s.id, "CANCELLED")}>Cancel</GlassButton>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create new shipment */}
      {shippable.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-dashed border-white/15 p-2.5">
          <p className="text-xs font-medium text-muted-foreground">Create a shipment ({state.totalRemaining} item(s) unshipped)</p>
          {shippable.map((it) => (
            <div key={it.orderItemId} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={(qty[it.orderItemId] ?? 0) > 0} onChange={(e) => setQty((q) => ({ ...q, [it.orderItemId]: e.target.checked ? it.remainingQty : 0 }))} className="size-4 accent-primary" />
              <span className="min-w-0 flex-1 truncate">{it.name}</span>
              <span className="text-xs text-muted-foreground">{it.remainingQty} left</span>
              <input type="number" min={0} max={it.remainingQty} value={qty[it.orderItemId] ?? 0} disabled={(qty[it.orderItemId] ?? 0) === 0}
                onChange={(e) => setQty((q) => ({ ...q, [it.orderItemId]: Math.max(0, Math.min(it.remainingQty, parseInt(e.target.value || "0", 10))) }))}
                className="glass-input-surface h-8 w-14 rounded-lg px-2 text-center text-sm outline-none" />
            </div>
          ))}
          {branches && branches.length > 0 && (
            <GlassSelect value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">Fulfilling branch (default)</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </GlassSelect>
          )}
          <div className="grid grid-cols-2 gap-2">
            <GlassInput placeholder="Carrier (opt.)" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
            <GlassInput placeholder="Tracking (opt.)" value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </div>
          <GlassButton size="sm" className="w-full" loading={creating} onClick={createShipment} disabled={chosen.length === 0}><Plus className="size-4" /> Create shipment</GlassButton>
        </div>
      ) : shipments.length > 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-success"><Check className="size-3.5" /> All items fulfilled.</p>
      ) : (
        <p className="text-xs text-muted-foreground">No items to fulfill.</p>
      )}
    </div>
  );
}
