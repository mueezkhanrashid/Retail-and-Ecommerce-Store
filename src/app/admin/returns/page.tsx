"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Repeat, Plus, Check, X, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

export default function ReturnsPage() {
  const { data, isLoading } = useSWR("/api/returns");
  const { data: ordersRes } = useSWR("/api/orders");
  const returns = data?.data ?? [];
  const orders = ordersRes?.data ?? [];
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({ type: "RETURN" });
  const [saving, setSaving] = React.useState(false);

  async function create() {
    if (!form.orderId) { toast.error("Select an order"); return; }
    setSaving(true);
    const res = await apiPost("/api/returns", { ...form, refundAmount: Math.round(Number(form.refundAmount || 0) * 100) });
    setSaving(false);
    if (res) { toast.success("Return request created"); setOpen(false); setForm({ type: "RETURN" }); mutate("/api/returns"); }
  }
  async function setStatus(r: any, status: string) {
    const res = await apiPost(`/api/returns/${r.id}`, { status }, "PATCH");
    if (res) { toast.success(`Return ${status.toLowerCase()}`); mutate("/api/returns"); }
  }

  const columns: Column<any>[] = [
    { key: "rmaNumber", header: "RMA", render: (r) => <span className="font-medium">{r.rmaNumber}</span> },
    { key: "order", header: "Order", render: (r) => r.order?.orderNumber ?? "—" },
    { key: "type", header: "Type", render: (r) => <Badge variant="outline">{r.type}</Badge> },
    { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
    { key: "refundAmount", header: "Refund", align: "right", render: (r) => formatMoney(r.refundAmount) },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "COMPLETED" || r.status === "APPROVED" ? "success" : r.status === "REJECTED" ? "destructive" : "warning"}>{r.status}</Badge> },
    {
      key: "actions", header: "", align: "right",
      render: (r) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "REQUESTED" && <>
            <GlassButton variant="ghost" size="sm" onClick={() => setStatus(r, "APPROVED")}><Check className="size-4 text-success" /></GlassButton>
            <GlassButton variant="ghost" size="sm" onClick={() => setStatus(r, "REJECTED")}><X className="size-4 text-destructive" /></GlassButton>
          </>}
          {r.status === "APPROVED" && <GlassButton variant="secondary" size="sm" onClick={() => setStatus(r, "COMPLETED")}><PackageCheck className="size-4" /> Complete & Restock</GlassButton>}
        </div>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Repeat />} title="Returns & Refunds" description="Return requests, refund approval & exchanges (restocks on completion)"
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> New Return</GlassButton>} />
      <DataTable columns={columns} data={returns} loading={isLoading} emptyTitle="No return requests" />

      <GlassModal open={open} onOpenChange={setOpen} title="New Return Request"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={create}>Create</GlassButton></>}>
        <div className="space-y-3">
          <GlassSelect label="Order" value={form.orderId ?? ""} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
            <option value="">Select order…</option>
            {orders.map((o: any) => <option key={o.id} value={o.id}>{o.orderNumber} — {o.customer?.name ?? "Guest"} ({formatMoney(o.total)})</option>)}
          </GlassSelect>
          <GlassSelect label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="RETURN">Return</option><option value="EXCHANGE">Exchange</option>
          </GlassSelect>
          <GlassInput label="Reason" value={form.reason ?? ""} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Damaged item" />
          <GlassInput label="Refund Amount (Rs)" type="number" value={form.refundAmount ?? ""} onChange={(e) => setForm({ ...form, refundAmount: e.target.value })} />
        </div>
      </GlassModal>
    </div>
  );
}
