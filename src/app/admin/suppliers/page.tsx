"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { Plus, Truck, Wallet, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput } from "@/components/glass/glass-input";
import { formatMoney } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";
import { SupplierScorecard } from "@/components/admin/supplier-scorecard";

export default function SuppliersPage() {
  const router = useRouter();
  const { data, isLoading } = useSWR("/api/suppliers");
  const allSuppliers = data?.data ?? [];
  const [q, setQ] = React.useState("");
  const suppliers = q
    ? allSuppliers.filter((s: any) => `${s.name} ${s.contactName ?? ""} ${s.email ?? ""} ${s.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    : allSuppliers;
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({});
  const [saving, setSaving] = React.useState(false);

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/suppliers", form);
    setSaving(false);
    if (res) { toast.success("Supplier added"); setOpen(false); setForm({}); mutate("/api/suppliers"); }
  }

  const columns: Column<any>[] = [
    { key: "name", header: "Supplier", render: (s) => <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-secondary/15 text-secondary"><Truck className="size-4" /></span><div><p className="font-medium">{s.name}</p><p className="text-xs text-muted-foreground">{s.contactName ?? "—"}</p></div></div> },
    { key: "phone", header: "Phone", render: (s) => s.phone ?? "—" },
    { key: "email", header: "Email", render: (s) => s.email ?? "—" },
    { key: "balance", header: "Balance", align: "right", render: (s) => formatMoney(s.balance) },
    { key: "po", header: "POs", align: "right", render: (s) => s._count.purchaseOrders },
  ];

  const totalPayable = allSuppliers.reduce((sum: number, s: any) => sum + Number(s.balance ?? 0), 0);
  const totalPOs = allSuppliers.reduce((sum: number, s: any) => sum + (s._count?.purchaseOrders ?? 0), 0);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Suppliers"
        icon={<Truck />}
        description="Vendor directory, balances and purchase-order history."
        stats={[
          { label: "Suppliers", value: allSuppliers.length, icon: <Truck /> },
          { label: "Total payable", value: formatMoney(totalPayable), tone: totalPayable ? "warning" : "success", icon: <Wallet /> },
          { label: "Purchase orders", value: totalPOs, tone: "primary", icon: <ShoppingBag /> },
        ]}
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Add Supplier</GlassButton>}
      />
      <SupplierScorecard />
      <DataTable columns={columns} data={suppliers} loading={isLoading} searchable searchPlaceholder="Search suppliers…" onSearch={setQ} emptyTitle="No suppliers" rowAction={(s) => router.push(`/admin/suppliers/${s.id}`)} />
      <GlassModal open={open} onOpenChange={setOpen} title="New Supplier"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>Save</GlassButton></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><GlassInput label="Company Name" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <GlassInput label="Contact Person" value={form.contactName ?? ""} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
          <GlassInput label="Phone" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <GlassInput label="Email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <GlassInput label="Products Supplied" value={form.products ?? ""} onChange={(e) => setForm({ ...form, products: e.target.value })} />
          <div className="sm:col-span-2"><GlassInput label="Address" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        </div>
      </GlassModal>
    </div>
  );
}
