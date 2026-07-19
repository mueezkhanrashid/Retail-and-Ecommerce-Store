"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { CreditCard, ClipboardList, Wallet, Package } from "lucide-react";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const statusVariant: Record<string, any> = { DELIVERED: "success", SHIPPED: "secondary", PROCESSING: "warning", PENDING: "muted", CONFIRMED: "default", CANCELLED: "destructive", RETURNED: "destructive" };
const payVariant: Record<string, any> = { PAID: "success", UNPAID: "warning", AWAITING_CONFIRMATION: "warning", CREDIT: "secondary", PARTIAL: "warning", REFUNDED: "muted" };
const payLabel: Record<string, string> = { AWAITING_CONFIRMATION: "AWAITING", CREDIT: "ON CREDIT" };

export default function OrdersPage() {
  const router = useRouter();
  const { data, isLoading } = useSWR("/api/orders");
  const orders = data?.data ?? [];

  const columns: Column<any>[] = [
    { key: "orderNumber", header: "Order", render: (o) => <div><p className="font-medium">{o.orderNumber}</p><p className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</p></div> },
    { key: "customer", header: "Customer", render: (o) => o.customer?.name ?? "Guest" },
    { key: "channel", header: "Channel", render: (o) => <Badge variant="outline">{o.channel}</Badge> },
    { key: "total", header: "Total", align: "right", render: (o) => formatMoney(o.total) },
    { key: "paymentStatus", header: "Payment", render: (o) => <Badge variant={payVariant[o.paymentStatus] ?? "muted"}>{payLabel[o.paymentStatus] ?? o.paymentStatus}</Badge> },
    { key: "status", header: "Status", render: (o) => <Badge variant={statusVariant[o.status]}>{o.status}</Badge> },
  ];

  // Bulk status updates on selected orders.
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  async function bulkStatus(newStatus: string, clear: () => void) {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setBulkBusy(true);
    await Promise.all(ids.map((id) => apiPost(`/api/orders/${id}`, { status: newStatus }, "PATCH")));
    setBulkBusy(false);
    toast.success(`${ids.length} order(s) → ${newStatus}`);
    clear(); mutate("/api/orders");
  }

  // KPI roll-up for the header chips.
  const totalRevenue = orders.reduce((s: number, o: any) => s + (o.total ?? 0), 0);
  const awaitingCount = orders.filter((o: any) => o.paymentStatus === "AWAITING_CONFIRMATION" || o.paymentStatus === "UNPAID").length;
  const openCount = orders.filter((o: any) => !["DELIVERED", "CANCELLED", "RETURNED"].includes(o.status)).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Orders"
        icon={<ClipboardList />}
        description="Track, fulfill and reconcile every online & POS order."
        stats={[
          { label: "Total orders", value: orders.length, icon: <ClipboardList /> },
          { label: "Open / in-flight", value: openCount, tone: openCount ? "warning" : "default", icon: <Package /> },
          { label: "Awaiting payment", value: awaitingCount, tone: awaitingCount ? "destructive" : "success", icon: <Wallet /> },
          { label: "Gross value", value: formatMoney(totalRevenue), tone: "primary", icon: <CreditCard /> },
        ]}
      />
      <DataTable
        columns={columns} data={orders} loading={isLoading} emptyTitle="No orders"
        rowAction={(o) => router.push(`/admin/orders/${o.id}`)}
        selectable selectedIds={selected} onSelectionChange={setSelected}
        bulkBar={(_s, clear) => (
          <>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkStatus("CONFIRMED", clear)}>Confirm</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkStatus("PROCESSING", clear)}>Processing</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkStatus("SHIPPED", clear)}>Shipped</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkStatus("DELIVERED", clear)}>Delivered</GlassButton>
            <GlassButton variant="ghost" size="sm" onClick={clear}>Clear</GlassButton>
          </>
        )}
      />
    </div>
  );
}
