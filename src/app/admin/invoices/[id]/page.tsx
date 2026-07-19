"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, Download, FileText, User, Mail, Phone, MapPin, Copy, Calendar, Building2 } from "lucide-react";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { downloadInvoicePDF } from "@/lib/pdf";

const statusVariant: Record<string, any> = { PAID: "success", OVERDUE: "destructive", CANCELLED: "muted", ISSUED: "warning" };

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  // Hydrate from the list first (fast), fall back to the single endpoint for deep links.
  const { data: listRes } = useSWR("/api/invoices");
  const fromList = (listRes?.data ?? []).find((i: any) => i.id === id);
  const { data: oneRes } = useSWR(!fromList && id ? `/api/invoices/${id}` : null);
  const inv = fromList ?? oneRes?.data;

  if (!inv) {
    return (
      <div className="animate-fade-in space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
      </div>
    );
  }

  const items = inv.order?.items ?? inv.posSale?.items ?? [];
  const sourceRef = inv.order?.orderNumber ?? inv.posSale?.receiptNumber ?? null;

  return (
    <div className="animate-fade-in">
      <button onClick={() => router.push("/admin/invoices")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to invoices
      </button>

      {/* Hero */}
      <GlassCard className="mb-4 overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-6"><FileText /></div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{inv.invoiceNumber}</h1>
                <button onClick={() => { navigator.clipboard?.writeText(inv.invoiceNumber); toast.success("Copied"); }} className="text-muted-foreground transition hover:text-primary" title="Copy invoice number"><Copy className="size-3.5" /></button>
              </div>
              <p className="text-sm text-muted-foreground">{formatDate(inv.createdAt)} · <Badge variant="outline">{inv.type}</Badge>{sourceRef ? ` · from ${sourceRef}` : ""}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant[inv.status] ?? "muted"}>{inv.status}</Badge>
            <GlassButton variant="secondary" size="sm" onClick={() => downloadInvoicePDF(inv)}><Download className="size-4" /> Download PDF</GlassButton>
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Line items */}
        <GlassCard>
          <GlassCardHeader><GlassCardTitle>Line Items</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="p-0">
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">No line items linked to this invoice.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3 font-semibold">Description</th>
                    <th className="px-5 py-3 text-center font-semibold">Qty</th>
                    <th className="px-5 py-3 text-right font-semibold">Unit Price</th>
                    <th className="px-5 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i: any, idx: number) => (
                    <tr key={idx} className="border-b border-[hsl(var(--border))] last:border-0">
                      <td className="px-5 py-3 font-medium">{i.name}</td>
                      <td className="px-5 py-3 text-center tabular-nums">{i.quantity}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{formatMoney(i.unitPrice)}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatMoney(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="space-y-1.5 border-t border-[hsl(var(--border))] p-5 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatMoney(inv.subtotal)}</span></div>
              {Number(inv.discount) > 0 && <div className="flex justify-between text-success"><span>Discount</span><span className="tabular-nums">−{formatMoney(inv.discount)}</span></div>}
              {Number(inv.tax) > 0 && <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tabular-nums">{formatMoney(inv.tax)}</span></div>}
              <div className="mt-1 flex justify-between border-t border-[hsl(var(--border))] pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums text-primary">{formatMoney(inv.total)}</span></div>
            </div>
          </GlassCardContent>
        </GlassCard>

        {/* Sidebar */}
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><User className="size-4 text-primary" /><GlassCardTitle className="text-base">Billed To</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-2.5 text-sm">
              <p className="text-base font-semibold">{inv.customer?.name ?? "Walk-in Customer"}</p>
              {inv.customer?.email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="size-3.5" /> {inv.customer.email}</p>}
              {inv.customer?.phone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-3.5" /> {inv.customer.phone}</p>}
              {inv.customer?.address && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 size-3.5 shrink-0" /> {inv.customer.address}</p>}
              {inv.customer?.id && <GlassButton variant="ghost" size="sm" className="mt-1 w-full" onClick={() => router.push(`/admin/customers/${inv.customer.id}`)}>View customer profile</GlassButton>}
            </GlassCardContent>
          </GlassCard>

          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Building2 className="size-4 text-primary" /><GlassCardTitle className="text-base">Details</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Type</p><p className="font-medium">{inv.type}</p></div>
              <div><p className="text-xs text-muted-foreground">Status</p><p className="font-medium">{inv.status}</p></div>
              <div><p className="text-xs text-muted-foreground">Issued</p><p className="font-medium">{formatDate(inv.createdAt)}</p></div>
              {inv.dueDate && <div><p className="text-xs text-muted-foreground">Due</p><p className="font-medium">{formatDate(inv.dueDate)}</p></div>}
              {sourceRef && <div className="col-span-2"><p className="text-xs text-muted-foreground">Source</p><p className="font-medium">{sourceRef}</p></div>}
            </GlassCardContent>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
