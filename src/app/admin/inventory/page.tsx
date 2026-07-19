"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Boxes, Package, Pencil, AlertTriangle, ArrowLeftRight, ClipboardCheck, TrendingUp, TrendingDown, Ban } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { StatCard } from "@/components/admin/stat-card";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, cn } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const TABS = [
  { key: "stock", label: "Stock Levels" },
  { key: "reports", label: "Fast / Slow / Dead" },
  { key: "batches", label: "Batches & Expiry" },
  { key: "audit", label: "Movements & Audit" },
];

export default function InventoryPage() {
  const [tab, setTab] = React.useState("stock");
  const { data, isLoading } = useSWR("/api/inventory");
  const { data: repRes } = useSWR(tab === "reports" ? "/api/inventory/reports" : null);
  const { data: auditRes } = useSWR(tab === "audit" ? "/api/inventory/audit" : null);
  const { data: batchRes } = useSWR(tab === "batches" ? "/api/batches" : null);
  const { data: branchRes } = useSWR("/api/branches");
  const rows = data?.data?.rows ?? [];
  const val = data?.data?.valuation;
  const branches = branchRes?.data ?? [];

  const [edit, setEdit] = React.useState<any>(null);
  const [qty, setQty] = React.useState(0);
  const [note, setNote] = React.useState("");
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [tf, setTf] = React.useState<any>({ quantity: 1 });
  const [batchOpen, setBatchOpen] = React.useState(false);
  const [batchForm, setBatchForm] = React.useState<any>({ quantity: 0 });
  const [saving, setSaving] = React.useState(false);

  async function addBatch() {
    if (!batchForm.productId || !batchForm.batchNo) { toast.error("Product and batch number required"); return; }
    setSaving(true);
    const res = await apiPost("/api/batches", { productId: batchForm.productId, batchNo: batchForm.batchNo, quantity: Number(batchForm.quantity), expiryDate: batchForm.expiryDate || null });
    setSaving(false);
    if (res) { toast.success("Batch added"); setBatchOpen(false); setBatchForm({ quantity: 0 }); mutate("/api/batches"); }
  }

  async function adjust() {
    setSaving(true);
    const res = await apiPost("/api/inventory/adjust", { productId: edit.id, newQuantity: Number(qty), note });
    setSaving(false);
    if (res) { toast.success("Stock adjusted"); setEdit(null); setNote(""); mutate("/api/inventory"); }
  }
  async function transfer() {
    if (!tf.productId || !tf.fromBranchId || !tf.toBranchId) { toast.error("Fill all fields"); return; }
    setSaving(true);
    const res = await apiPost("/api/inventory/transfer", { ...tf, quantity: Number(tf.quantity) });
    setSaving(false);
    if (res) { toast.success("Stock transferred"); setTransferOpen(false); setTf({ quantity: 1 }); mutate("/api/inventory"); }
  }

  const columns: Column<any>[] = [
    { key: "name", header: "Product", render: (r) => <div className="flex items-center gap-3">{r.image ? <img src={r.image} className="size-9 rounded-lg object-cover" alt="" /> : <div className="grid size-9 place-items-center rounded-lg bg-white/10"><Package className="size-4" /></div>}<div><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.sku}</p></div></div> },
    { key: "category", header: "Category" },
    { key: "quantity", header: "On Hand", align: "right", render: (r) => <span className="font-semibold">{r.quantity}</span> },
    { key: "reorderLevel", header: "Reorder", align: "right" },
    { key: "value", header: "Value", align: "right", render: (r) => formatMoney(r.value) },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "OUT" ? "destructive" : r.status === "LOW" ? "warning" : "success"}>{r.status === "OK" ? "In Stock" : r.status === "LOW" ? "Low" : "Out"}</Badge> },
    { key: "actions", header: "", align: "right", render: (r) => <GlassButton variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEdit(r); setQty(r.quantity); }}><Pencil className="size-4" /></GlassButton> },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader title="Inventory" icon={<Boxes />} description="Stock tracking, transfer, audit & valuation"
        action={<GlassButton variant="secondary" onClick={() => setTransferOpen(true)}><ArrowLeftRight className="size-4" /> Transfer</GlassButton>} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Units" value={val ? String(val.totalUnits) : "—"} icon={<Boxes />} accent="primary" />
        <StatCard label="Cost Value" value={val ? formatMoney(val.costValue) : "—"} icon={<Package />} accent="secondary" />
        <StatCard label="Retail Value" value={val ? formatMoney(val.retailValue) : "—"} icon={<Package />} accent="success" />
        <StatCard label="Low/Out Items" value={String(rows.filter((r: any) => r.status !== "OK").length)} icon={<AlertTriangle />} accent="warning" />
      </div>

      <div className="mb-4 inline-flex flex-wrap gap-1 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-1 shadow-sm">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all", tab === t.key ? "bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.4)]" : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground")}>{t.label}</button>
        ))}
      </div>

      {tab === "stock" && <DataTable columns={columns} data={rows} loading={isLoading} searchable searchPlaceholder="Search inventory…" emptyTitle="No inventory" />}

      {tab === "reports" && (
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { key: "fast", title: "Fast Moving", icon: TrendingUp, color: "text-success", data: repRes?.data?.fast },
            { key: "slow", title: "Slow Moving", icon: TrendingDown, color: "text-warning", data: repRes?.data?.slow },
            { key: "dead", title: "Dead Stock", icon: Ban, color: "text-destructive", data: repRes?.data?.dead },
          ].map((c) => (
            <GlassCard key={c.key}>
              <GlassCardHeader className="flex-row items-center gap-2"><c.icon className={cn("size-4", c.color)} /><GlassCardTitle className="text-base">{c.title}</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {!repRes ? <Skeleton className="h-40" /> : (c.data ?? []).length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">None 🎉</p> : (
                  <div className="space-y-2">{(c.data ?? []).map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between text-sm"><span className="truncate pr-2">{p.name}</span><Badge variant="muted">{p.soldCount} sold</Badge></div>
                  ))}</div>
                )}
              </GlassCardContent>
            </GlassCard>
          ))}
        </div>
      )}

      {tab === "batches" && (
        <div>
          <div className="mb-3 flex justify-end">
            <GlassButton size="sm" onClick={() => setBatchOpen(true)}>+ Add Batch</GlassButton>
          </div>
          <GlassCard className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="px-4 py-3">Batch No</th><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3">Expiry</th><th className="px-4 py-3">Status</th></tr></thead>
                <tbody>
                  {!batchRes ? Array.from({ length: 4 }).map((_, i) => <tr key={i}><td colSpan={5} className="px-4 py-3"><Skeleton className="h-5" /></td></tr>)
                  : (batchRes.data ?? []).length === 0 ? <tr><td colSpan={5}><EmptyState icon={<Boxes />} title="No batches" description="Add batches with expiry dates for perishable products." /></td></tr>
                  : (batchRes.data ?? []).map((b: any) => (
                    <tr key={b.id} className="border-b border-[hsl(var(--border))] transition-colors hover:bg-primary/[0.04]">
                      <td className="px-4 py-3 font-medium">{b.batchNo}</td>
                      <td className="px-4 py-3">{b.product}</td>
                      <td className="px-4 py-3 text-right">{b.quantity}</td>
                      <td className="px-4 py-3">{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-3"><Badge variant={b.status === "EXPIRED" ? "destructive" : b.status === "EXPIRING" ? "warning" : "success"}>{b.status === "OK" ? "Good" : b.status === "EXPIRING" ? "Expiring soon" : "Expired"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}

      {tab === "audit" && (
        <GlassCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="px-4 py-3">Type</th><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Change</th><th className="px-4 py-3">Reference</th></tr></thead>
              <tbody>
                {!auditRes ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={4} className="px-4 py-3"><Skeleton className="h-5" /></td></tr>)
                : (auditRes.data ?? []).map((m: any) => (
                  <tr key={m.id} className="border-b border-[hsl(var(--border))] transition-colors hover:bg-primary/[0.04]">
                    <td className="px-4 py-3"><Badge variant="outline">{m.type}</Badge></td>
                    <td className="px-4 py-3">{m.product?.name}</td>
                    <td className={cn("px-4 py-3 text-right font-medium", m.quantity >= 0 ? "text-success" : "text-destructive")}>{m.quantity >= 0 ? "+" : ""}{m.quantity}</td>
                    <td className="px-4 py-3 text-muted-foreground">{m.reference ?? m.note ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Adjust modal */}
      <GlassModal open={!!edit} onOpenChange={() => setEdit(null)} title="Stock Adjustment" size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setEdit(null)}>Cancel</GlassButton><GlassButton loading={saving} onClick={adjust}>Save</GlassButton></>}>
        {edit && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Adjusting <span className="font-medium text-foreground">{edit.name}</span> (current: {edit.quantity})</p>
            <GlassInput label="New Quantity" type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            <GlassInput label="Reason / Note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Stock count correction" />
          </div>
        )}
      </GlassModal>

      {/* Transfer modal */}
      <GlassModal open={transferOpen} onOpenChange={setTransferOpen} title="Stock Transfer" size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setTransferOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={transfer}>Transfer</GlassButton></>}>
        <div className="space-y-3">
          <GlassSelect label="Product" value={tf.productId ?? ""} onChange={(e) => setTf({ ...tf, productId: e.target.value })}>
            <option value="">Select product…</option>
            {rows.map((r: any) => <option key={r.id} value={r.id}>{r.name} ({r.quantity})</option>)}
          </GlassSelect>
          <div className="grid grid-cols-2 gap-3">
            <GlassSelect label="From Branch" value={tf.fromBranchId ?? ""} onChange={(e) => setTf({ ...tf, fromBranchId: e.target.value })}>
              <option value="">Select…</option>{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </GlassSelect>
            <GlassSelect label="To Branch" value={tf.toBranchId ?? ""} onChange={(e) => setTf({ ...tf, toBranchId: e.target.value })}>
              <option value="">Select…</option>{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </GlassSelect>
          </div>
          <GlassInput label="Quantity" type="number" value={tf.quantity} onChange={(e) => setTf({ ...tf, quantity: e.target.value })} />
        </div>
      </GlassModal>

      {/* Batch modal */}
      <GlassModal open={batchOpen} onOpenChange={setBatchOpen} title="Add Batch" size="sm"
        footer={<><GlassButton variant="ghost" onClick={() => setBatchOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={addBatch}>Add Batch</GlassButton></>}>
        <div className="space-y-3">
          <GlassSelect label="Product" value={batchForm.productId ?? ""} onChange={(e) => setBatchForm({ ...batchForm, productId: e.target.value })}>
            <option value="">Select product…</option>
            {rows.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </GlassSelect>
          <GlassInput label="Batch Number" value={batchForm.batchNo ?? ""} onChange={(e) => setBatchForm({ ...batchForm, batchNo: e.target.value })} placeholder="e.g. BATCH-2026-01" />
          <div className="grid grid-cols-2 gap-3">
            <GlassInput label="Quantity" type="number" value={batchForm.quantity} onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })} />
            <GlassInput label="Expiry Date" type="date" value={batchForm.expiryDate ?? ""} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} />
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
