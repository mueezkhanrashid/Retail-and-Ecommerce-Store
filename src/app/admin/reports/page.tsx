"use client";

import * as React from "react";
import useSWR from "swr";
import { FileText, FileSpreadsheet, FileDown, Package, Users, Truck, Wallet, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { exportExcel, exportCSV } from "@/lib/export";
import { formatMoney } from "@/lib/utils";
import { toast } from "sonner";

const fetcher = (u: string) => fetch(u).then((r) => r.json());

const REPORTS = [
  { key: "products", label: "Inventory Report", icon: Package, url: "/api/products", accent: "primary",
    map: (d: any[]) => d.map((p) => ({ Name: p.name, SKU: p.sku, Category: p.category?.name ?? "", Stock: p.totalStock, Cost: p.costPrice / 100, Price: p.sellingPrice / 100 })) },
  { key: "orders", label: "Sales Report", icon: ShoppingBag, url: "/api/orders", accent: "secondary",
    map: (d: any[]) => d.map((o) => ({ Order: o.orderNumber, Customer: o.customer?.name ?? "Guest", Total: o.total / 100, Status: o.status, Date: new Date(o.createdAt).toLocaleDateString() })) },
  { key: "customers", label: "Customer Report", icon: Users, url: "/api/customers", accent: "success",
    map: (d: any[]) => d.map((c) => ({ Name: c.name, Email: c.email ?? "", Phone: c.phone ?? "", Segment: c.segment, Points: c.loyaltyPoints, Tier: c.membershipLevel })) },
  { key: "suppliers", label: "Supplier Report", icon: Truck, url: "/api/suppliers", accent: "warning",
    map: (d: any[]) => d.map((s) => ({ Name: s.name, Phone: s.phone ?? "", Email: s.email ?? "", Balance: s.balance / 100 })) },
  { key: "expenses", label: "Expense Report", icon: Wallet, url: "/api/expenses", accent: "destructive",
    map: (d: any) => (d.expenses ?? []).map((e: any) => ({ Date: new Date(e.date).toLocaleDateString(), Category: e.category, Description: e.description, Amount: e.amount / 100 })) },
];

export default function ReportsPage() {
  async function run(r: typeof REPORTS[number], format: "xlsx" | "csv" | "pdf") {
    const res = await fetcher(r.url);
    const rows = r.map(res.data);
    if (!rows.length) { toast.error("No data to export"); return; }
    if (format === "xlsx") await exportExcel(rows, r.key);
    else if (format === "csv") exportCSV(rows, r.key);
    else {
      const win = window.open("", "_blank");
      if (!win) return;
      const headers = Object.keys(rows[0]);
      win.document.write(`<html><head><title>${r.label}</title><style>body{font-family:Inter,sans-serif;padding:30px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}th{background:#f3f0ff}</style></head><body><h2>${r.label}</h2><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row: any) => `<tr>${headers.map((h) => `<td>${row[h]}</td>`).join("")}</tr>`).join("")}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);
      win.document.close();
    }
    toast.success(`${r.label} exported`);
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<FileText />} title="Reports" description="Generate and export business reports as PDF, Excel or CSV" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <GlassCard key={r.key} hover className="p-6">
            <div className="mb-4 grid size-12 place-items-center rounded-xl bg-primary/15 text-primary"><r.icon className="size-6" /></div>
            <h3 className="text-lg font-semibold">{r.label}</h3>
            <p className="mt-1 text-sm text-muted-foreground">Export full {r.label.toLowerCase()}.</p>
            <div className="mt-4 flex gap-2">
              <GlassButton variant="secondary" size="sm" onClick={() => run(r, "pdf")}><FileDown className="size-4" /> PDF</GlassButton>
              <GlassButton variant="secondary" size="sm" onClick={() => run(r, "xlsx")}><FileSpreadsheet className="size-4" /> Excel</GlassButton>
              <GlassButton variant="secondary" size="sm" onClick={() => run(r, "csv")}><FileText className="size-4" /> CSV</GlassButton>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
