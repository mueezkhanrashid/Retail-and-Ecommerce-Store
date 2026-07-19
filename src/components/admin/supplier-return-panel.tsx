"use client";

import * as React from "react";
import { mutate } from "swr";
import { RotateCcw, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

/**
 * Supplier returns / debit notes. Lets purchasing return defective or excess
 * received goods to a supplier, which reduces stock, credits inventory cost back
 * and raises a debit note against the supplier's ledger.
 */
export function SupplierReturnPanel({ supplier }: { supplier: any }) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [poId, setPoId] = React.useState("");
  const [lines, setLines] = React.useState<{ productId: string; quantity: string }[]>([{ productId: "", quantity: "1" }]);
  const [saving, setSaving] = React.useState(false);

  // Products this supplier has actually supplied (from received/partly-received POs).
  const supplierProducts = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string; sku: string }>();
    for (const po of supplier.purchaseOrders ?? []) {
      for (const it of po.items ?? []) {
        if (it.product && (it.received ?? 0) > 0) map.set(it.product.id, { id: it.product.id, name: it.product.name, sku: it.product.sku });
      }
    }
    return [...map.values()];
  }, [supplier]);

  function setLine(i: number, patch: any) { setLines(lines.map((l, idx) => idx === i ? { ...l, ...patch } : l)); }
  function addLine() { setLines([...lines, { productId: "", quantity: "1" }]); }
  function removeLine(i: number) { setLines(lines.filter((_, idx) => idx !== i)); }

  async function submit() {
    const items = lines
      .map((l) => ({ productId: l.productId, quantity: Number(l.quantity) }))
      .filter((l) => l.productId && l.quantity > 0);
    if (!items.length) { toast.error("Add at least one product & quantity to return"); return; }
    setSaving(true);
    const res = await apiPost<any>("/api/supplier-returns", {
      supplierId: supplier.id,
      poId: poId || null,
      reason: reason || null,
      items,
    });
    setSaving(false);
    if (res) {
      toast.success(`Debit note ${res.returnNumber} raised — ${formatMoney(res.total)} credited back`);
      setOpen(false); setLines([{ productId: "", quantity: "1" }]); setReason(""); setPoId("");
      mutate(`/api/suppliers/${supplier.id}`);
    }
  }

  const returns = supplier.returns ?? [];

  return (
    <GlassCard>
      <GlassCardHeader className="flex-row items-center justify-between">
        <div className="flex items-center gap-2"><RotateCcw className="size-4 text-warning" /><GlassCardTitle>Returns &amp; Debit Notes</GlassCardTitle></div>
        <GlassButton size="sm" variant="secondary" onClick={() => setOpen(true)} disabled={supplierProducts.length === 0}>
          <Undo2 className="size-4" /> Return goods
        </GlassButton>
      </GlassCardHeader>
      <GlassCardContent>
        {returns.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No returns raised for this supplier.</p>
        ) : (
          <div className="space-y-2">
            {returns.map((r: any) => (
              <div key={r.id} className="rounded-lg glass-1 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <div><p className="font-medium">{r.returnNumber}</p><p className="text-xs text-muted-foreground">{formatDate(r.createdAt)} · {r.items.length} line(s){r.reason ? ` · ${r.reason}` : ""}</p></div>
                  <div className="flex items-center gap-2"><span className="font-semibold text-warning">−{formatMoney(r.total)}</span><Badge variant={r.status === "COMPLETED" ? "secondary" : "destructive"}>{r.status}</Badge></div>
                </div>
                <ul className="mt-1 text-xs text-muted-foreground">
                  {r.items.map((it: any) => <li key={it.id}>{it.quantity} × {it.product?.name ?? "Item"} @ {formatMoney(it.unitCost)}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </GlassCardContent>

      <GlassModal open={open} onOpenChange={setOpen} title={`Return goods to ${supplier.name}`} size="lg"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={submit}><Undo2 className="size-4" /> Raise debit note</GlassButton></>}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Returning goods reduces stock, credits the inventory cost back (at FIFO landed cost) and raises a <strong>debit note</strong> against the supplier ledger.</p>
          <GlassSelect label="Related PO (optional)" value={poId} onChange={(e) => setPoId(e.target.value)}>
            <option value="">— No specific PO —</option>
            {(supplier.purchaseOrders ?? []).filter((po: any) => ["RECEIVED", "PARTIAL", "PAID"].includes(po.status)).map((po: any) => (
              <option key={po.id} value={po.id}>{po.poNumber} · {formatDate(po.createdAt)}</option>
            ))}
          </GlassSelect>
          <div className="space-y-2">
            <p className="text-sm font-medium">Items to return</p>
            {lines.map((l, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1">
                  <GlassSelect value={l.productId} onChange={(e) => setLine(i, { productId: e.target.value })}>
                    <option value="">Select product…</option>
                    {supplierProducts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </GlassSelect>
                </div>
                <div className="w-24"><GlassInput type="number" min={1} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} placeholder="Qty" /></div>
                <GlassButton variant="ghost" size="icon" onClick={() => removeLine(i)}><Trash2 className="size-4 text-destructive" /></GlassButton>
              </div>
            ))}
            <GlassButton variant="secondary" size="sm" onClick={addLine}><Plus className="size-4" /> Add Item</GlassButton>
          </div>
          <GlassInput label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged on arrival, wrong item" />
        </div>
      </GlassModal>
    </GlassCard>
  );
}
