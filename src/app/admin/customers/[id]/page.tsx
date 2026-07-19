"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR, { mutate } from "swr";
import { ArrowLeft, Star, Award, Package, BookOpen, StickyNote, Plus, ShoppingCart, CreditCard, CheckCircle2, XCircle, Clock, Mail, Phone, MapPin, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea } from "@/components/glass/glass-input";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const tierColor: Record<string, any> = { BRONZE: "muted", SILVER: "outline", GOLD: "warning", PLATINUM: "secondary" };

function MiniStat({ icon, label, value, tone = "default" }: { icon: React.ReactNode; label: string; value: string; tone?: "default" | "primary" | "success" | "warning" }) {
  const toneCls = { default: "text-foreground", primary: "text-primary", success: "text-success", warning: "text-warning" }[tone];
  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5 transition-colors hover:border-primary/25">
      <div className="mb-1.5 grid size-8 place-items-center rounded-lg bg-primary/[0.08] text-primary [&_svg]:size-4">{icon}</div>
      <p className={`text-lg font-bold tabular-nums leading-tight ${toneCls}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data, isLoading } = useSWR(`/api/customers/${id}`);
  const c = data?.data;
  const [note, setNote] = React.useState("");
  const [points, setPoints] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [limitRs, setLimitRs] = React.useState("");
  const [payAmt, setPayAmt] = React.useState("");
  const [payMethod, setPayMethod] = React.useState("CASH");
  const [payRef, setPayRef] = React.useState("");
  const [creditBusy, setCreditBusy] = React.useState(false);

  async function addNote() {
    if (!note && !points) return;
    setSaving(true);
    const res = await apiPost(`/api/customers/${id}`, { body: note || `Loyalty adjustment: ${points} pts`, points: points ? Number(points) : undefined, pointsReason: "Manual" });
    setSaving(false);
    if (res) { toast.success("Saved"); setNote(""); setPoints(""); mutate(`/api/customers/${id}`); }
  }
  async function saveLimit() {
    setCreditBusy(true);
    const res = await apiPost(`/api/customers/${id}`, { creditLimitRs: Number(limitRs) || 0 }, "PATCH");
    setCreditBusy(false);
    if (res) { toast.success("Credit limit updated"); setLimitRs(""); mutate(`/api/customers/${id}`); }
  }
  async function recordPayment() {
    const amt = Number(payAmt);
    if (!amt || amt <= 0) { toast.error("Enter a valid amount"); return; }
    setCreditBusy(true);
    const res = await apiPost(`/api/customers/${id}/credit`, { action: "record", amountRs: amt, method: payMethod, reference: payRef || undefined });
    setCreditBusy(false);
    if (res) { toast.success("Payment recorded"); setPayAmt(""); setPayRef(""); mutate(`/api/customers/${id}`); }
  }
  async function decidePayment(paymentId: string, confirm: boolean) {
    setCreditBusy(true);
    const res = await apiPost(`/api/customers/${id}/credit`, { action: confirm ? "confirm" : "reject", paymentId });
    setCreditBusy(false);
    if (res) { toast.success(confirm ? "Payment confirmed" : "Payment rejected"); mutate(`/api/customers/${id}`); }
  }

  if (isLoading || !c) return <div className="animate-fade-in space-y-4"><Skeleton className="h-8 w-40" /><Skeleton className="h-40 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;

  const orderCount = (c.orders?.length ?? 0) + (c.posSales?.length ?? 0);
  const available = Math.max(0, Number(c.creditLimit || 0) - Number(c.creditBalance || 0));

  return (
    <div className="animate-fade-in">
      <button onClick={() => router.push("/admin/customers")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" /> Back to customers</button>

      {/* Hero banner */}
      <GlassCard className="mb-4 overflow-hidden">
        <div className="relative border-b border-[hsl(var(--border))] p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-primary/[0.06] blur-2xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-primary/10 text-2xl font-bold text-primary ring-1 ring-primary/15">{c.name[0]}</span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{c.name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Badge variant="default">{c.segment}</Badge>
                  <Badge variant={tierColor[c.membershipLevel]}>{c.membershipLevel}</Badge>
                  {c.city && <span className="text-sm text-muted-foreground">· {c.city}</span>}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:text-right">
              {c.email && <p className="flex items-center gap-2 sm:justify-end"><Mail className="size-3.5" /> {c.email}</p>}
              {c.phone && <p className="flex items-center gap-2 sm:justify-end"><Phone className="size-3.5" /> {c.phone}</p>}
              {c.address && <p className="flex items-center gap-2 sm:justify-end"><MapPin className="size-3.5" /> {c.address}</p>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
          <MiniStat icon={<Award />} label="Total spent" value={formatMoney(c.totalSpent)} tone="primary" />
          <MiniStat icon={<ShoppingCart />} label="Orders" value={String(orderCount)} />
          <MiniStat icon={<Star />} label="Loyalty points" value={String(c.loyaltyPoints)} tone="primary" />
          <MiniStat icon={<CreditCard />} label="Credit owed" value={formatMoney(Number(c.creditBalance || 0))} tone={Number(c.creditBalance || 0) > 0 ? "warning" : "success"} />
        </div>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          {/* Store credit */}
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><CreditCard className="size-4 text-primary" /><GlassCardTitle className="text-base">Store Credit</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[hsl(var(--border))] p-2.5"><p className="text-[10px] text-muted-foreground">Limit</p><p className="text-sm font-bold tabular-nums">{formatMoney(Number(c.creditLimit || 0))}</p></div>
                <div className="rounded-xl border border-[hsl(var(--border))] p-2.5"><p className="text-[10px] text-muted-foreground">Owed</p><p className="text-sm font-bold tabular-nums text-warning">{formatMoney(Number(c.creditBalance || 0))}</p></div>
                <div className="rounded-xl border border-[hsl(var(--border))] p-2.5"><p className="text-[10px] text-muted-foreground">Available</p><p className="text-sm font-bold tabular-nums text-success">{formatMoney(available)}</p></div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Set credit limit (Rs)</p>
                <div className="flex gap-2">
                  <GlassInput type="number" value={limitRs} onChange={(e) => setLimitRs(e.target.value)} placeholder={String(Number(c.creditLimit || 0) / 100)} />
                  <GlassButton size="sm" loading={creditBusy} onClick={saveLimit}>Save</GlassButton>
                </div>
                <p className="text-[10px] text-muted-foreground">Set 0 to disable buying on credit.</p>
              </div>
              {Number(c.creditBalance || 0) > 0 && (
                <div className="space-y-2 border-t border-[hsl(var(--border))] pt-3">
                  <p className="text-xs font-medium text-muted-foreground">Record a payment</p>
                  <div className="flex gap-2">
                    <GlassInput type="number" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} placeholder="Amount (Rs)" />
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="glass-input-surface h-11 rounded-xl px-2 text-sm outline-none focus:ring-2 focus:ring-primary/30">
                      <option value="CASH">Cash</option><option value="EASYPAISA">Easypaisa</option><option value="JAZZCASH">JazzCash</option><option value="BANK">Bank</option>
                    </select>
                  </div>
                  <GlassInput value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Reference (optional)" />
                  <GlassButton size="sm" className="w-full" loading={creditBusy} onClick={recordPayment}><Plus className="size-4" /> Record Payment</GlassButton>
                </div>
              )}
            </GlassCardContent>
          </GlassCard>

          {/* Pending credit payments */}
          {(c.creditPayments ?? []).some((p: any) => p.status === "PENDING") && (
            <GlassCard className="border-warning/30 bg-warning/[0.04]">
              <GlassCardContent className="p-5">
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-warning"><Clock className="size-4" /> Payments awaiting confirmation</p>
                <div className="space-y-2">
                  {(c.creditPayments ?? []).filter((p: any) => p.status === "PENDING").map((p: any) => (
                    <div key={p.id} className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold tabular-nums">{formatMoney(Number(p.amount))}</span>
                        <Badge variant="warning">{p.method}</Badge>
                      </div>
                      {p.reference && <p className="text-xs text-muted-foreground">Ref: {p.reference}</p>}
                      {p.proof && <a href={p.proof} target="_blank" rel="noreferrer" className="mt-1 block"><img src={p.proof} alt="proof" className="max-h-32 rounded-lg ring-1 ring-[hsl(var(--border))]" /></a>}
                      <div className="mt-2 flex gap-2">
                        <GlassButton size="sm" variant="success" loading={creditBusy} onClick={() => decidePayment(p.id, true)}><CheckCircle2 className="size-3.5" /> Confirm</GlassButton>
                        <GlassButton size="sm" variant="ghost" loading={creditBusy} onClick={() => decidePayment(p.id, false)}><XCircle className="size-3.5" /> Reject</GlassButton>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCardContent>
            </GlassCard>
          )}

          {/* Note / points */}
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><StickyNote className="size-4 text-primary" /><GlassCardTitle className="text-base">Add Note / Adjust Points</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-2">
              <GlassTextarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note about this customer…" />
              <GlassInput type="number" value={points} onChange={(e) => setPoints(e.target.value)} placeholder="± loyalty points (optional)" />
              <GlassButton size="sm" className="w-full" loading={saving} onClick={addNote}><Plus className="size-4" /> Save</GlassButton>
            </GlassCardContent>
          </GlassCard>
        </div>

        <div className="space-y-4">
          {/* Purchase history */}
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Package className="size-4 text-primary" /><GlassCardTitle>Purchase History</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {orderCount === 0 ? <EmptyState icon={<Package />} title="No purchases yet" description="This customer hasn't placed any orders." /> : (
                <div className="space-y-2">
                  {c.orders.map((o: any) => (
                    <button key={o.id} onClick={() => router.push(`/admin/orders/${o.id}`)} className="flex w-full items-center justify-between rounded-lg border border-[hsl(var(--border))] p-3 text-left text-sm transition-colors hover:border-primary/25 hover:bg-primary/[0.03]">
                      <div><p className="font-medium">{o.orderNumber} <Badge variant="outline">Online</Badge></p><p className="text-xs text-muted-foreground">{formatDate(o.createdAt)} · {o.items.length} items</p></div>
                      <div className="text-right"><p className="font-semibold tabular-nums">{formatMoney(o.total)}</p><Badge variant={o.status === "DELIVERED" ? "success" : "muted"}>{o.status}</Badge></div>
                    </button>
                  ))}
                  {c.posSales.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between rounded-lg border border-[hsl(var(--border))] p-3 text-sm">
                      <div><p className="font-medium">{s.receiptNumber} <Badge variant="secondary">POS</Badge></p><p className="text-xs text-muted-foreground">{formatDate(s.createdAt)}</p></div>
                      <p className="font-semibold tabular-nums">{formatMoney(s.total)}</p>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>

          <div className="grid gap-4 md:grid-cols-2">
            <GlassCard>
              <GlassCardHeader className="flex-row items-center gap-2"><BookOpen className="size-4 text-primary" /><GlassCardTitle className="text-base">Ledger</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {c.ledger.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">No ledger entries</p> : (
                  <div className="space-y-1 text-sm">
                    {c.ledger.map((l: any) => (
                      <div key={l.id} className="flex justify-between border-b border-[hsl(var(--border))] py-1.5 last:border-0"><span className="text-muted-foreground">{l.description}</span><span className="tabular-nums">{formatMoney(l.balance)}</span></div>
                    ))}
                  </div>
                )}
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader className="flex-row items-center gap-2"><StickyNote className="size-4 text-primary" /><GlassCardTitle className="text-base">Notes</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {c.notes.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">No notes</p> : (
                  <div className="space-y-2 text-sm">
                    {c.notes.map((n: any) => (
                      <div key={n.id} className="rounded-lg border border-[hsl(var(--border))] p-2.5"><p>{n.body}</p><p className="mt-1 text-[10px] text-muted-foreground">{n.author} · {formatDate(n.createdAt)}</p></div>
                    ))}
                  </div>
                )}
              </GlassCardContent>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
