"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { Plus, Plus as PlusIcon, Trash2, ShoppingBag, Wallet, PackageCheck, Clock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const statusVariant: Record<string, any> = { DRAFT: "muted", PENDING_APPROVAL: "warning", ORDERED: "warning", PARTIAL: "secondary", RECEIVED: "secondary", INVOICED: "default", PAID: "success", CANCELLED: "destructive" };
const statusLabel: Record<string, string> = { PENDING_APPROVAL: "PENDING APPROVAL" };

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const { data, isLoading } = useSWR("/api/purchase-orders");
  const { data: supRes } = useSWR("/api/suppliers");
  const { data: prodRes } = useSWR("/api/products?status=ACTIVE");
  const pos = data?.data ?? [];
  const suppliers = supRes?.data ?? [];
  const products = prodRes?.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [supplierId, setSupplierId] = React.useState("");
  const [lines, setLines] = React.useState<any[]>([{ productId: "", quantity: 1, unitCost: 0 }]);
  const [saving, setSaving] = React.useState(false);

  function addLine() { setLines([...lines, { productId: "", quantity: 1, unitCost: 0 }]); }
  function setLine(i: number, patch: any) { setLines(lines.map((l, idx) => idx === i ? { ...l, ...patch } : l)); }
  function removeLine(i: number) { setLines(lines.filter((_, idx) => idx !== i)); }
  const subtotal = lines.reduce((s, l) => s + (Number(l.unitCost) * 100) * Number(l.quantity || 0), 0);

  async function create() {
    if (!supplierId || lines.some((l) => !l.productId)) { toast.error("Select supplier and products"); return; }
    setSaving(true);
    const res = await apiPost("/api/purchase-orders", {
      supplierId,
      items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), unitCost: Math.round(Number(l.unitCost) * 100) })),
    });
    setSaving(false);
    if (res) { toast.success("Purchase order created"); setOpen(false); setLines([{ productId: "", quantity: 1, unitCost: 0 }]); setSupplierId(""); mutate("/api/purchase-orders"); }
  }

  const columns: Column<any>[] = [
    { key: "poNumber", header: "PO #", render: (p) => <div><p className="font-medium">{p.poNumber}</p><p className="text-xs text-muted-foreground">{formatDate(p.createdAt)}</p></div> },
    { key: "supplier", header: "Supplier", render: (p) => p.supplier?.name },
    {
      key: "items", header: "Received", align: "right", render: (p) => {
        const ordered = p.items.reduce((s: number, i: any) => s + i.quantity, 0);
        const recv = p.items.reduce((s: number, i: any) => s + (i.received ?? 0), 0);
        return <span className={recv > ordered ? "text-warning" : ""}>{recv}/{ordered}</span>;
      },
    },
    { key: "total", header: "Total", align: "right", render: (p) => formatMoney(p.total) },
    { key: "status", header: "Status", render: (p) => <Badge variant={statusVariant[p.status]}>{statusLabel[p.status] ?? p.status}</Badge> },
  ];

  // KPI roll-up.
  const openValue = pos.filter((p: any) => !["PAID", "CANCELLED"].includes(p.status)).reduce((s: number, p: any) => s + Number(p.total ?? 0), 0);
  const awaitingApproval = pos.filter((p: any) => p.status === "PENDING_APPROVAL").length;
  const toReceive = pos.filter((p: any) => ["ORDERED", "PARTIAL"].includes(p.status)).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<ShoppingBag />}
        title="Purchase Orders"
        description="PO → Approval → Goods Received (GRN, landed cost) → Inventory → Invoice → Ledger"
        stats={[
          { label: "Purchase orders", value: pos.length, icon: <ShoppingBag /> },
          { label: "Awaiting approval", value: awaitingApproval, tone: awaitingApproval ? "warning" : "default", icon: <Clock /> },
          { label: "To receive", value: toReceive, tone: toReceive ? "primary" : "default", icon: <PackageCheck /> },
          { label: "Open value", value: formatMoney(openValue), tone: "primary", icon: <Wallet /> },
        ]}
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> New PO</GlassButton>}
      />
      <DataTable columns={columns} data={pos} loading={isLoading} emptyTitle="No purchase orders" rowAction={(p) => router.push(`/admin/purchase-orders/${p.id}`)} />

      {/* Create PO */}
      <GlassModal open={open} onOpenChange={setOpen} title="New Purchase Order" size="lg"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={create}>Create PO</GlassButton></>}>
        <div className="space-y-4">
          <GlassSelect label="Supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Select supplier…</option>
            {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </GlassSelect>
          <div className="space-y-2">
            <p className="text-sm font-medium">Items</p>
            {lines.map((l, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1">
                  <GlassSelect value={l.productId} onChange={(e) => setLine(i, { productId: e.target.value })}>
                    <option value="">Select product…</option>
                    {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </GlassSelect>
                </div>
                <div className="w-20"><GlassInput type="number" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} placeholder="Qty" /></div>
                <div className="w-28"><GlassInput type="number" value={l.unitCost} onChange={(e) => setLine(i, { unitCost: e.target.value })} placeholder="Cost Rs" /></div>
                <GlassButton variant="ghost" size="icon" onClick={() => removeLine(i)}><Trash2 className="size-4 text-destructive" /></GlassButton>
              </div>
            ))}
            <GlassButton variant="secondary" size="sm" onClick={addLine}><PlusIcon className="size-4" /> Add Item</GlassButton>
          </div>
          <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 p-3 text-sm">
            <span className="text-muted-foreground">Subtotal (+ 17% tax on receive)</span>
            <span className="font-semibold tabular-nums">{formatMoney(subtotal)}</span>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
