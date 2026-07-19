"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { toast } from "sonner";
import {
  ArrowLeft, ShoppingBag, CheckCircle2, PackageCheck, Wallet, AlertTriangle, ThumbsUp, ThumbsDown,
  Copy, Truck, Calendar, StickyNote, Package, Pencil, Plus as PlusIcon, Trash2,
} from "lucide-react";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const statusVariant: Record<string, any> = { DRAFT: "muted", PENDING_APPROVAL: "warning", ORDERED: "warning", PARTIAL: "secondary", RECEIVED: "secondary", INVOICED: "default", PAID: "success", CANCELLED: "destructive" };
const statusLabel: Record<string, string> = { PENDING_APPROVAL: "PENDING APPROVAL" };

// PO lifecycle timeline.
const FLOW = ["DRAFT", "ORDERED", "PARTIAL", "RECEIVED", "PAID"] as const;
const FLOW_LABEL: Record<string, string> = { DRAFT: "Draft", ORDERED: "Ordered", PARTIAL: "Receiving", RECEIVED: "Received", PAID: "Paid" };

function POTimeline({ status }: { status: string }) {
  if (status === "CANCELLED") {
    return <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-3 py-2.5 text-sm font-medium text-destructive"><AlertTriangle className="size-4" /> Cancelled</div>;
  }
  // PENDING_APPROVAL sits between DRAFT and ORDERED visually.
  let activeIdx = FLOW.indexOf(status as any);
  if (status === "PENDING_APPROVAL" || status === "INVOICED") activeIdx = status === "INVOICED" ? FLOW.indexOf("RECEIVED") : 0;
  return (
    <div className="flex items-center">
      {FLOW.map((s, i) => {
        const done = i <= activeIdx;
        const current = i === activeIdx;
        return (
          <React.Fragment key={s}>
            <div className="flex flex-col items-center gap-1.5">
              <div className={`grid size-9 place-items-center rounded-full text-xs font-bold ring-1 transition-all ${done ? "bg-primary text-white ring-primary" : "bg-[hsl(var(--muted))] text-muted-foreground ring-[hsl(var(--border))]"} ${current ? "scale-110 shadow-[0_0_0_5px_hsl(var(--primary)/0.15)]" : ""}`}>{i + 1}</div>
              <span className={`text-[11px] font-medium ${done ? "text-foreground" : "text-muted-foreground"}`}>{FLOW_LABEL[s]}</span>
            </div>
            {i < FLOW.length - 1 && <div className={`mx-1.5 h-0.5 flex-1 rounded-full transition-colors ${i < activeIdx ? "bg-primary" : "bg-[hsl(var(--border))]"}`} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data, mutate: mutateOne } = useSWR(id ? `/api/purchase-orders/${id}` : null);
  const po = data?.data;
  const { data: prodRes } = useSWR("/api/products?status=ACTIVE");
  const products = prodRes?.data ?? [];

  const [busy, setBusy] = React.useState(false);

  // Edit (DRAFT only) modal.
  const [editOpen, setEditOpen] = React.useState(false);
  const [editLines, setEditLines] = React.useState<any[]>([]);
  const [editing, setEditing] = React.useState(false);
  function openEdit() {
    setEditLines((po.items ?? []).map((i: any) => ({ productId: i.productId, quantity: i.quantity, unitCost: Math.round(Number(i.unitCost) / 100) })));
    setEditOpen(true);
  }
  function setEditLine(i: number, patch: any) { setEditLines(editLines.map((l, idx) => idx === i ? { ...l, ...patch } : l)); }
  function addEditLine() { setEditLines([...editLines, { productId: "", quantity: 1, unitCost: 0 }]); }
  function removeEditLine(i: number) { setEditLines(editLines.filter((_, idx) => idx !== i)); }
  const editSubtotal = editLines.reduce((s, l) => s + (Number(l.unitCost) * 100) * Number(l.quantity || 0), 0);
  async function saveEdit() {
    if (editLines.some((l) => !l.productId)) { toast.error("Every line needs a product"); return; }
    setEditing(true);
    const res = await apiPost(`/api/purchase-orders/${id}`, {
      action: "edit",
      items: editLines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), unitCost: Math.round(Number(l.unitCost) * 100) })),
    }, "PATCH");
    setEditing(false);
    if (res) { toast.success("Purchase order updated"); setEditOpen(false); refresh(); }
  }

  // Receiving (GRN) modal.
  const [recvOpen, setRecvOpen] = React.useState(false);
  const [recvState, setRecvState] = React.useState<any>(null);
  const [recvQty, setRecvQty] = React.useState<Record<string, string>>({});
  const [freight, setFreight] = React.useState("");
  const [duty, setDuty] = React.useState("");
  const [otherCharges, setOtherCharges] = React.useState("");
  const [receiving, setReceiving] = React.useState(false);
  const [loadingState, setLoadingState] = React.useState(false);

  function refresh() { mutateOne(); mutate("/api/purchase-orders"); }

  async function confirmDraft() {
    setBusy(true);
    const res = await apiPost<any>(`/api/purchase-orders/${id}`, { action: "confirm" }, "PATCH");
    setBusy(false);
    if (res) { res.needsApproval ? toast.info("Exceeds approval limit — sent for manager approval.") : toast.success("Confirmed & sent"); refresh(); }
  }
  async function approve() {
    setBusy(true);
    const res = await apiPost(`/api/purchase-orders/${id}`, { action: "approve" }, "PATCH");
    setBusy(false);
    if (res) { toast.success("Approved & sent to supplier"); refresh(); }
  }
  async function reject() {
    setBusy(true);
    const res = await apiPost(`/api/purchase-orders/${id}`, { action: "reject", note: "Rejected by approver" }, "PATCH");
    setBusy(false);
    if (res) { toast.success("Rejected — returned to draft"); refresh(); }
  }
  async function pay() {
    setBusy(true);
    const res = await apiPost(`/api/purchase-orders/${id}`, { action: "pay" }, "PATCH");
    setBusy(false);
    if (res) { toast.success("Payment recorded"); refresh(); }
  }

  async function openReceive() {
    setRecvOpen(true); setRecvState(null); setRecvQty({}); setFreight(""); setDuty(""); setOtherCharges("");
    setLoadingState(true);
    const res = await apiPost<any>(`/api/purchase-orders/${id}`, { action: "receiving-state" }, "PATCH");
    setLoadingState(false);
    if (res?.lines) {
      setRecvState(res);
      const pre: Record<string, string> = {};
      for (const l of res.lines) pre[l.poItemId] = String(l.outstanding);
      setRecvQty(pre);
    } else { toast.error("Could not load PO lines"); setRecvOpen(false); }
  }

  async function submitReceive() {
    if (!recvState) return;
    const linesOut = recvState.lines.map((l: any) => ({ poItemId: l.poItemId, quantity: Number(recvQty[l.poItemId] || 0) })).filter((l: any) => l.quantity > 0);
    if (!linesOut.length) { toast.error("Enter at least one received quantity"); return; }
    setReceiving(true);
    const res = await apiPost<any>(`/api/purchase-orders/${id}`, {
      action: "receive", lines: linesOut,
      freight: Math.round(Number(freight || 0) * 100),
      duty: Math.round(Number(duty || 0) * 100),
      otherCharges: Math.round(Number(otherCharges || 0) * 100),
    }, "PATCH");
    setReceiving(false);
    if (res) { toast.success(res.fullyReceived ? "Goods received in full — PO complete" : "Partial receipt recorded — inventory updated"); setRecvOpen(false); setRecvState(null); refresh(); }
  }

  const landedCharges = (Number(freight || 0) + Number(duty || 0) + Number(otherCharges || 0)) * 100;

  if (!po) {
    return (
      <div className="animate-fade-in space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
      </div>
    );
  }

  const ordered = po.items.reduce((s: number, i: any) => s + i.quantity, 0);
  const received = po.items.reduce((s: number, i: any) => s + (i.received ?? 0), 0);

  return (
    <div className="animate-fade-in">
      <button onClick={() => router.push("/admin/purchase-orders")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to purchase orders
      </button>

      {/* Hero */}
      <GlassCard className="mb-4 overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-[hsl(var(--border))] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-6"><ShoppingBag /></div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{po.poNumber}</h1>
                <button onClick={() => { navigator.clipboard?.writeText(po.poNumber); toast.success("Copied"); }} className="text-muted-foreground transition hover:text-primary" title="Copy PO number"><Copy className="size-3.5" /></button>
              </div>
              <p className="text-sm text-muted-foreground">{formatDate(po.createdAt)} · {po.supplier?.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant[po.status]}>{statusLabel[po.status] ?? po.status}</Badge>
            {po.status === "DRAFT" && <>
              <GlassButton variant="ghost" size="sm" onClick={openEdit}><Pencil className="size-4" /> Edit</GlassButton>
              <GlassButton size="sm" loading={busy} onClick={confirmDraft}><CheckCircle2 className="size-4" /> Confirm & send</GlassButton>
            </>}
            {po.status === "PENDING_APPROVAL" && <>
              <GlassButton variant="ghost" size="sm" loading={busy} onClick={reject}><ThumbsDown className="size-4 text-destructive" /> Reject</GlassButton>
              <GlassButton size="sm" loading={busy} onClick={approve}><ThumbsUp className="size-4" /> Approve</GlassButton>
            </>}
            {(po.status === "ORDERED" || po.status === "PARTIAL") && <GlassButton variant="secondary" size="sm" onClick={openReceive}><PackageCheck className="size-4" /> {po.status === "PARTIAL" ? "Receive more" : "Receive goods"}</GlassButton>}
            {po.status === "RECEIVED" && <GlassButton variant="secondary" size="sm" loading={busy} onClick={pay}><Wallet className="size-4" /> Record payment</GlassButton>}
            {po.status === "PAID" && <Badge variant="success"><CheckCircle2 className="size-3" /> Complete</Badge>}
          </div>
        </div>
        <div className="p-5"><POTimeline status={po.status} /></div>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Items + receipts */}
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Items</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 text-center font-semibold">Ordered</th>
                    <th className="px-5 py-3 text-center font-semibold">Received</th>
                    <th className="px-5 py-3 text-right font-semibold">Unit Cost</th>
                    <th className="px-5 py-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {po.items.map((i: any) => (
                    <tr key={i.id} className="border-b border-[hsl(var(--border))] last:border-0">
                      <td className="px-5 py-3"><p className="font-medium">{i.product?.name ?? "Item"}</p>{i.product?.sku && <p className="text-xs text-muted-foreground">{i.product.sku}</p>}</td>
                      <td className="px-5 py-3 text-center tabular-nums">{i.quantity}</td>
                      <td className={`px-5 py-3 text-center tabular-nums ${(i.received ?? 0) > i.quantity ? "text-warning" : (i.received ?? 0) === i.quantity ? "text-success" : ""}`}>{i.received ?? 0}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{formatMoney(Number(i.unitCost))}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatMoney(Number(i.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1.5 border-t border-[hsl(var(--border))] p-5 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatMoney(Number(po.subtotal))}</span></div>
                {Number(po.tax) > 0 && <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tabular-nums">{formatMoney(Number(po.tax))}</span></div>}
                <div className="mt-1 flex justify-between border-t border-[hsl(var(--border))] pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums text-primary">{formatMoney(Number(po.total))}</span></div>
              </div>
            </GlassCardContent>
          </GlassCard>

          {(po.receipts ?? []).length > 0 && (
            <GlassCard>
              <GlassCardHeader className="flex-row items-center gap-2"><PackageCheck className="size-4 text-primary" /><GlassCardTitle>Goods Received (GRN)</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                <ul className="space-y-2 text-sm">
                  {po.receipts.map((g: any) => (
                    <li key={g.id} className="flex justify-between rounded-lg border border-[hsl(var(--border))] px-3 py-2">
                      <span>{g.grnNumber} · {formatDate(g.createdAt)}{g.receivedBy ? ` · ${g.receivedBy}` : ""}</span>
                      <span className="tabular-nums">{(g.items ?? []).reduce((s: number, it: any) => s + it.quantity, 0)} unit(s) · {formatMoney(Number(g.total))}</span>
                    </li>
                  ))}
                </ul>
              </GlassCardContent>
            </GlassCard>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Truck className="size-4 text-primary" /><GlassCardTitle className="text-base">Supplier</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-2 text-sm">
              <p className="text-base font-semibold">{po.supplier?.name}</p>
              {po.supplier?.contactName && <p className="text-muted-foreground">{po.supplier.contactName}</p>}
              {po.supplier?.email && <p className="text-muted-foreground">{po.supplier.email}</p>}
              {po.supplier?.phone && <p className="text-muted-foreground">{po.supplier.phone}</p>}
              {po.supplierId && <GlassButton variant="ghost" size="sm" className="mt-1 w-full" onClick={() => router.push(`/admin/suppliers/${po.supplierId}`)}>View supplier profile</GlassButton>}
            </GlassCardContent>
          </GlassCard>

          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Package className="size-4 text-primary" /><GlassCardTitle className="text-base">Progress</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Ordered units</p><p className="font-medium tabular-nums">{ordered}</p></div>
              <div><p className="text-xs text-muted-foreground">Received units</p><p className={`font-medium tabular-nums ${received > ordered ? "text-warning" : ""}`}>{received}</p></div>
              {po.expectedAt && <div className="col-span-2"><p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Calendar className="size-3" /> Expected</p><p className="font-medium">{formatDate(po.expectedAt)}</p></div>}
            </GlassCardContent>
          </GlassCard>

          {po.notes && (
            <GlassCard>
              <GlassCardContent className="p-4 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><StickyNote className="size-3.5" /> Notes</p>
                <p className="mt-1">{po.notes}</p>
              </GlassCardContent>
            </GlassCard>
          )}
        </div>
      </div>

      {/* Receive goods (GRN) modal */}
      <GlassModal open={recvOpen} onOpenChange={(o) => { if (!o) { setRecvOpen(false); setRecvState(null); } }}
        title={`Receive Goods — ${po.poNumber}`} size="lg"
        footer={<><GlassButton variant="ghost" onClick={() => { setRecvOpen(false); setRecvState(null); }}>Cancel</GlassButton><GlassButton loading={receiving} disabled={!recvState} onClick={submitReceive}><PackageCheck className="size-4" /> Record Receipt</GlassButton></>}>
        {loadingState && <p className="py-6 text-center text-sm text-muted-foreground">Loading lines…</p>}
        {recvState && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Enter how many units actually arrived for each line. You can receive <strong>fewer</strong> (short delivery) or <strong>more</strong> (over-delivery) than ordered. Partial receipts leave the PO open.</p>
            <div className="overflow-hidden rounded-xl border border-[hsl(var(--border))]">
              <table className="w-full text-sm">
                <thead className="bg-[hsl(var(--muted))]/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2 text-left font-medium">Product</th>
                    <th className="p-2 text-right font-medium">Ordered</th>
                    <th className="p-2 text-right font-medium">Already recv.</th>
                    <th className="p-2 text-right font-medium">Outstanding</th>
                    <th className="p-2 text-right font-medium">Receive now</th>
                  </tr>
                </thead>
                <tbody>
                  {recvState.lines.map((l: any) => {
                    const q = Number(recvQty[l.poItemId] || 0);
                    const over = l.received + q > l.ordered;
                    return (
                      <tr key={l.poItemId} className="border-t border-[hsl(var(--border))]">
                        <td className="p-2"><p className="font-medium">{l.name}</p><p className="text-xs text-muted-foreground">{l.sku} · {formatMoney(l.unitCost)}/unit</p></td>
                        <td className="p-2 text-right">{l.ordered}</td>
                        <td className="p-2 text-right">{l.received}</td>
                        <td className="p-2 text-right">{l.outstanding}</td>
                        <td className="p-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {over && <span title="Over-delivery"><AlertTriangle className="size-3.5 text-warning" /></span>}
                            <input type="number" min={0} value={recvQty[l.poItemId] ?? ""} onChange={(e) => setRecvQty({ ...recvQty, [l.poItemId]: e.target.value })}
                              className="glass-input-surface h-9 w-20 rounded-lg px-2 text-right outline-none focus:ring-2 focus:ring-primary/30" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Landed cost (allocated across lines by value)</p>
              <div className="grid grid-cols-3 gap-2">
                <GlassInput type="number" value={freight} onChange={(e) => setFreight(e.target.value)} placeholder="Freight Rs" label="Freight" />
                <GlassInput type="number" value={duty} onChange={(e) => setDuty(e.target.value)} placeholder="Duty Rs" label="Duty" />
                <GlassInput type="number" value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} placeholder="Other Rs" label="Other" />
              </div>
              {landedCharges > 0 && <p className="mt-1 text-xs text-muted-foreground">These {formatMoney(landedCharges)} of charges are capitalised into inventory and spread across received units, raising each unit&apos;s FIFO landed cost.</p>}
            </div>
          </div>
        )}
      </GlassModal>

      {/* Edit PO (DRAFT only) */}
      <GlassModal open={editOpen} onOpenChange={(o) => { if (!o) setEditOpen(false); }} title={`Edit ${po.poNumber}`} size="lg"
        footer={<><GlassButton variant="ghost" onClick={() => setEditOpen(false)}>Cancel</GlassButton><GlassButton loading={editing} onClick={saveEdit}>Save changes</GlassButton></>}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Adjust quantities and unit costs before confirming. Totals recalculate on save.</p>
          <div className="space-y-2">
            {editLines.map((l, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1">
                  <GlassSelect value={l.productId} onChange={(e) => setEditLine(i, { productId: e.target.value })}>
                    <option value="">Select product…</option>
                    {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </GlassSelect>
                </div>
                <div className="w-20"><GlassInput type="number" value={l.quantity} onChange={(e) => setEditLine(i, { quantity: e.target.value })} placeholder="Qty" /></div>
                <div className="w-28"><GlassInput type="number" value={l.unitCost} onChange={(e) => setEditLine(i, { unitCost: e.target.value })} placeholder="Cost Rs" /></div>
                <GlassButton variant="ghost" size="icon" onClick={() => removeEditLine(i)}><Trash2 className="size-4 text-destructive" /></GlassButton>
              </div>
            ))}
            <GlassButton variant="secondary" size="sm" onClick={addEditLine}><PlusIcon className="size-4" /> Add Item</GlassButton>
          </div>
          <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 p-3 text-sm">
            <span className="text-muted-foreground">New subtotal</span>
            <span className="font-semibold tabular-nums">{formatMoney(editSubtotal)}</span>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
