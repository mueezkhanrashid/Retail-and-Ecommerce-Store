"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { StatCard } from "@/components/admin/stat-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const CATS = ["RENT", "SALARIES", "UTILITIES", "MARKETING", "MISC"];

export default function ExpensesPage() {
  const { data, isLoading } = useSWR("/api/expenses");
  const expenses = data?.data?.expenses ?? [];
  const byCat = data?.data?.byCategory ?? [];
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<any>({ category: "RENT", method: "CASH" });
  const [saving, setSaving] = React.useState(false);
  const total = byCat.reduce((s: number, c: any) => s + c.total, 0);

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/expenses", { ...form, amount: Math.round(Number(form.amount) * 100) });
    setSaving(false);
    if (res) { toast.success("Expense recorded"); setOpen(false); setForm({ category: "RENT", method: "CASH" }); mutate("/api/expenses"); }
  }

  const columns: Column<any>[] = [
    { key: "date", header: "Date", render: (e) => formatDate(e.date) },
    { key: "category", header: "Category", render: (e) => <Badge variant="outline">{e.category}</Badge> },
    { key: "description", header: "Description" },
    { key: "paidTo", header: "Paid To", render: (e) => e.paidTo ?? "—" },
    { key: "amount", header: "Amount", align: "right", render: (e) => <span className="font-semibold text-destructive">{formatMoney(e.amount)}</span> },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Wallet />}
        title="Expenses"
        description="Track operating expenses across categories."
        stats={[
          { label: "Total spent", value: formatMoney(total), tone: "warning", icon: <Wallet /> },
          { label: "Entries", value: expenses.length, icon: <Wallet /> },
          { label: "Categories", value: byCat.length, tone: "primary", icon: <Wallet /> },
        ]}
        action={<GlassButton onClick={() => setOpen(true)}><Plus className="size-4" /> Add Expense</GlassButton>}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total" value={formatMoney(total)} icon={<Wallet />} accent="destructive" />
        {byCat.map((c: any) => <StatCard key={c.category} label={c.category} value={formatMoney(c.total)} icon={<Wallet />} accent="warning" />)}
      </div>
      <DataTable columns={columns} data={expenses} loading={isLoading} emptyTitle="No expenses" />
      <GlassModal open={open} onOpenChange={setOpen} title="New Expense"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>Save</GlassButton></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <GlassSelect label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</GlassSelect>
          <GlassInput label="Amount (Rs)" type="number" value={form.amount ?? ""} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <div className="sm:col-span-2"><GlassInput label="Description" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <GlassInput label="Paid To" value={form.paidTo ?? ""} onChange={(e) => setForm({ ...form, paidTo: e.target.value })} />
          <GlassSelect label="Method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>CASH</option><option>BANK</option></GlassSelect>
        </div>
      </GlassModal>
    </div>
  );
}
