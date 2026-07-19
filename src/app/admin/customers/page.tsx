"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { Plus, Users, Mail, Phone, Crown, Coins, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { formatMoney } from "@/lib/utils";

const levelColor: Record<string, any> = { BRONZE: "muted", SILVER: "outline", GOLD: "warning", PLATINUM: "secondary" };

export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const { data, isLoading } = useSWR(`/api/customers?q=${encodeURIComponent(q)}`);
  const customers = data?.data ?? [];
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({ segment: "REGULAR" });
  const [saving, setSaving] = React.useState(false);

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/customers", form);
    setSaving(false);
    if (res) { toast.success("Customer added"); setOpen(false); setForm({ segment: "REGULAR" }); mutate(`/api/customers?q=${encodeURIComponent(q)}`); }
  }

  const columns: Column<any>[] = [
    { key: "name", header: "Customer", render: (c) => <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-primary/15 font-semibold text-primary">{c.name[0]}</span><div><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.city ?? "—"}</p></div></div> },
    { key: "contact", header: "Contact", render: (c) => <div className="text-xs text-muted-foreground"><p className="flex items-center gap-1"><Mail className="size-3" />{c.email ?? "—"}</p><p className="flex items-center gap-1"><Phone className="size-3" />{c.phone ?? "—"}</p></div> },
    { key: "segment", header: "Segment", render: (c) => <Badge variant="default">{c.segment}</Badge> },
    { key: "membershipLevel", header: "Tier", render: (c) => <Badge variant={levelColor[c.membershipLevel]}>{c.membershipLevel}</Badge> },
    { key: "credit", header: "Credit", align: "right", render: (c) => Number(c.creditBalance) > 0
        ? <span className="font-semibold text-warning tabular-nums">{formatMoney(Number(c.creditBalance))}</span>
        : Number(c.creditLimit) > 0 ? <span className="text-xs text-success">Available</span> : <span className="text-xs text-muted-foreground">—</span> },
    { key: "loyaltyPoints", header: "Points", align: "right", render: (c) => <span className="font-semibold text-primary">{c.loyaltyPoints}</span> },
    { key: "orders", header: "Orders", align: "right", render: (c) => c._count.orders + c._count.posSales },
  ];

  // Bulk segment change for selected customers.
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  async function bulkSegment(segment: string, clear: () => void) {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setBulkBusy(true);
    await Promise.all(ids.map((id) => apiPost(`/api/customers/${id}`, { segment }, "PATCH")));
    setBulkBusy(false);
    toast.success(`${ids.length} customer(s) → ${segment}`);
    clear(); mutate(`/api/customers?q=${encodeURIComponent(q)}`);
  }

  // Header KPI roll-up.
  const vipCount = customers.filter((c: any) => c.segment === "VIP").length;
  const totalPoints = customers.reduce((s: number, c: any) => s + (c.loyaltyPoints ?? 0), 0);
  const outstandingCredit = customers.reduce((s: number, c: any) => s + Number(c.creditBalance ?? 0), 0);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Customers"
        icon={<Users />}
        description="Your customer base with tiers, loyalty points and store credit."
        stats={[
          { label: "Total customers", value: customers.length, icon: <Users /> },
          { label: "VIP customers", value: vipCount, tone: "primary", icon: <Crown /> },
          { label: "Loyalty points", value: totalPoints.toLocaleString(), tone: "primary", icon: <Coins /> },
          { label: "Credit outstanding", value: formatMoney(outstandingCredit), tone: outstandingCredit ? "warning" : "success", icon: <Wallet /> },
        ]}
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Add Customer</GlassButton>}
      />
      <DataTable
        columns={columns} data={customers} loading={isLoading} searchable searchPlaceholder="Search customers…" onSearch={setQ}
        emptyTitle="No customers" rowAction={(c) => router.push(`/admin/customers/${c.id}`)}
        selectable selectedIds={selected} onSelectionChange={setSelected}
        bulkBar={(_s, clear) => (
          <>
            <span className="text-xs text-muted-foreground">Set segment:</span>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkSegment("VIP", clear)}>VIP</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkSegment("WHOLESALE", clear)}>Wholesale</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkSegment("REGULAR", clear)}>Regular</GlassButton>
            <GlassButton variant="ghost" size="sm" onClick={clear}>Clear</GlassButton>
          </>
        )}
      />

      <GlassModal open={open} onOpenChange={setOpen} title="New Customer"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>Save</GlassButton></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><GlassInput label="Name" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <GlassInput label="Email" type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <GlassInput label="Phone" value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <GlassInput label="City" value={form.city ?? ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <GlassSelect label="Segment" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })}>
            <option>REGULAR</option><option>VIP</option><option>WHOLESALE</option><option>NEW</option>
          </GlassSelect>
          <div className="sm:col-span-2"><GlassInput label="Address" value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        </div>
      </GlassModal>
    </div>
  );
}
