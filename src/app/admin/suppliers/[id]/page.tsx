"use client";

import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { ArrowLeft, Truck, BookOpen, ShoppingBag, Mail, Phone, MapPin, Wallet, Package } from "lucide-react";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { SupplierReturnPanel } from "@/components/admin/supplier-return-panel";

const poStatus: Record<string, any> = { DRAFT: "muted", PENDING_APPROVAL: "warning", ORDERED: "warning", PARTIAL: "secondary", RECEIVED: "secondary", PAID: "success", CANCELLED: "destructive" };

function MiniStat({ icon, label, value, tone = "default" }: { icon: React.ReactNode; label: string; value: string; tone?: "default" | "primary" | "warning" }) {
  const toneCls = { default: "text-foreground", primary: "text-primary", warning: "text-warning" }[tone];
  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5 transition-colors hover:border-primary/25">
      <div className="mb-1.5 grid size-8 place-items-center rounded-lg bg-primary/[0.08] text-primary [&_svg]:size-4">{icon}</div>
      <p className={`text-lg font-bold tabular-nums leading-tight ${toneCls}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

export default function SupplierDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data, isLoading } = useSWR(`/api/suppliers/${id}`);
  const s = data?.data;

  if (isLoading || !s) return <div className="animate-fade-in space-y-4"><Skeleton className="h-8 w-40" /><Skeleton className="h-40 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;

  const openPOs = (s.purchaseOrders ?? []).filter((p: any) => !["PAID", "CANCELLED"].includes(p.status)).length;

  return (
    <div className="animate-fade-in">
      <button onClick={() => router.push("/admin/suppliers")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" /> Back to suppliers</button>

      {/* Hero banner */}
      <GlassCard className="mb-4 overflow-hidden">
        <div className="relative border-b border-[hsl(var(--border))] p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-primary/[0.06] blur-2xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-8"><Truck /></span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{s.name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{s.contactName ?? "—"}</p>
                {s.products && <p className="mt-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">Supplies:</span> {s.products}</p>}
              </div>
            </div>
            <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:text-right">
              {s.email && <p className="flex items-center gap-2 sm:justify-end"><Mail className="size-3.5" /> {s.email}</p>}
              {s.phone && <p className="flex items-center gap-2 sm:justify-end"><Phone className="size-3.5" /> {s.phone}</p>}
              {s.address && <p className="flex items-center gap-2 sm:justify-end"><MapPin className="size-3.5" /> {s.address}</p>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 p-5">
          <MiniStat icon={<Wallet />} label="Outstanding" value={formatMoney(s.balance)} tone={Number(s.balance) > 0 ? "warning" : "default"} />
          <MiniStat icon={<ShoppingBag />} label="Purchase orders" value={String(s.purchaseOrders?.length ?? 0)} tone="primary" />
          <MiniStat icon={<Package />} label="Open POs" value={String(openPOs)} />
        </div>
      </GlassCard>

      <div className="space-y-4">
        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><ShoppingBag className="size-4 text-primary" /><GlassCardTitle>Purchase Orders</GlassCardTitle></GlassCardHeader>
          <GlassCardContent>
            {s.purchaseOrders.length === 0 ? <EmptyState icon={<ShoppingBag />} title="No purchase orders" description="No POs have been raised for this supplier yet." /> : (
              <div className="space-y-2">
                {s.purchaseOrders.map((po: any) => (
                  <div key={po.id} className="flex items-center justify-between rounded-lg border border-[hsl(var(--border))] p-3 text-sm transition-colors hover:border-primary/25">
                    <div><p className="font-medium">{po.poNumber}</p><p className="text-xs text-muted-foreground">{formatDate(po.createdAt)} · {po.items.length} items</p></div>
                    <div className="flex items-center gap-2"><span className="font-semibold tabular-nums">{formatMoney(po.total)}</span><Badge variant={poStatus[po.status]}>{po.status}</Badge></div>
                  </div>
                ))}
              </div>
            )}
          </GlassCardContent>
        </GlassCard>

        <SupplierReturnPanel supplier={s} />

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><BookOpen className="size-4 text-primary" /><GlassCardTitle>Supplier Ledger</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="p-0">
            {s.ledger.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">No ledger entries</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="px-5 py-3">Date</th><th className="px-5 py-3">Description</th><th className="px-5 py-3 text-right">Debit</th><th className="px-5 py-3 text-right">Credit</th><th className="px-5 py-3 text-right">Balance</th></tr></thead>
                  <tbody>{s.ledger.map((l: any) => (
                    <tr key={l.id} className="border-b border-[hsl(var(--border))] last:border-0"><td className="px-5 py-2.5">{formatDate(l.date)}</td><td className="px-5 py-2.5">{l.description}</td><td className="px-5 py-2.5 text-right tabular-nums text-destructive">{l.debit ? formatMoney(l.debit) : "—"}</td><td className="px-5 py-2.5 text-right tabular-nums text-success">{l.credit ? formatMoney(l.credit) : "—"}</td><td className="px-5 py-2.5 text-right font-medium tabular-nums">{formatMoney(l.balance)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </GlassCardContent>
        </GlassCard>
      </div>
    </div>
  );
}
