"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { FileText, Download, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { downloadInvoicePDF } from "@/lib/pdf";

export default function InvoicesPage() {
  const router = useRouter();
  const { data, isLoading } = useSWR("/api/invoices");
  const allInvoices = data?.data ?? [];
  const [q, setQ] = React.useState("");
  const invoices = q
    ? allInvoices.filter((i: any) =>
        `${i.invoiceNumber} ${i.customer?.name ?? ""} ${i.type} ${i.status}`.toLowerCase().includes(q.toLowerCase()))
    : allInvoices;

  const columns: Column<any>[] = [
    { key: "invoiceNumber", header: "Invoice", render: (i) => <div><p className="font-medium">{i.invoiceNumber}</p><p className="text-xs text-muted-foreground">{formatDate(i.createdAt)}</p></div> },
    { key: "type", header: "Type", render: (i) => <Badge variant="outline">{i.type}</Badge> },
    { key: "customer", header: "Customer", render: (i) => i.customer?.name ?? "Walk-in" },
    { key: "total", header: "Total", align: "right", render: (i) => formatMoney(i.total) },
    { key: "status", header: "Status", render: (i) => <Badge variant={i.status === "PAID" ? "success" : i.status === "OVERDUE" ? "destructive" : "warning"}>{i.status}</Badge> },
    { key: "actions", header: "", align: "right", render: (i) => <GlassButton variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); downloadInvoicePDF(i); }}><Download className="size-4" /> PDF</GlassButton> },
  ];

  const paid = allInvoices.filter((i: any) => i.status === "PAID");
  const overdue = allInvoices.filter((i: any) => i.status === "OVERDUE");
  const outstanding = allInvoices.filter((i: any) => i.status !== "PAID").reduce((s: number, i: any) => s + (i.total ?? 0), 0);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Invoices"
        icon={<FileText />}
        description="Sales, purchase & tax invoices in one ledger."
        stats={[
          { label: "Total invoices", value: allInvoices.length, icon: <FileText /> },
          { label: "Paid", value: paid.length, tone: "success", icon: <CheckCircle2 /> },
          { label: "Overdue", value: overdue.length, tone: overdue.length ? "destructive" : "default", icon: <AlertTriangle /> },
          { label: "Outstanding", value: formatMoney(outstanding), tone: outstanding ? "warning" : "success", icon: <Clock /> },
        ]}
      />
      <DataTable columns={columns} data={invoices} loading={isLoading} searchable searchPlaceholder="Search invoices…" onSearch={setQ} emptyTitle="No invoices" rowAction={(i) => router.push(`/admin/invoices/${i.id}`)} />
    </div>
  );
}
