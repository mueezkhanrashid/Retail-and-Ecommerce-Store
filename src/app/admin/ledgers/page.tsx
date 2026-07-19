"use client";

import * as React from "react";
import useSWR from "swr";
import { BookOpen, Scale } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate, cn } from "@/lib/utils";

const TABS = [
  { key: "customer", label: "Customer Ledger" },
  { key: "supplier", label: "Supplier Ledger" },
  { key: "journal", label: "Journal & Trial Balance" },
];

export default function LedgersPage() {
  const [tab, setTab] = React.useState("customer");
  const [partyId, setPartyId] = React.useState<string | null>(null);
  const isLedger = tab === "customer" || tab === "supplier";
  const { data: ledgerRes, isLoading: lLoad } = useSWR(isLedger ? `/api/ledgers?type=${tab}${partyId ? `&id=${partyId}` : ""}` : null);
  const { data: jRes, isLoading: jLoad } = useSWR(tab === "journal" ? "/api/journal" : null);

  const parties = ledgerRes?.data?.parties ?? [];
  const entries = ledgerRes?.data?.entries ?? [];
  const journal = jRes?.data?.entries ?? [];
  const trial = jRes?.data?.trial ?? [];
  const totalDr = trial.reduce((s: number, t: any) => s + t.debit, 0);
  const totalCr = trial.reduce((s: number, t: any) => s + t.credit, 0);

  React.useEffect(() => { setPartyId(null); }, [tab]);

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<BookOpen />} title="Ledgers & Journal" description="Customer, supplier, journal entries & trial balance" />
      <div className="mb-6 inline-flex gap-1 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-1 shadow-sm">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all", tab === t.key ? "bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.4)]" : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground")}>{t.label}</button>
        ))}
      </div>

      {isLedger ? (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <GlassCard className="h-fit p-2">
            {lLoad ? <Skeleton className="h-40" /> : parties.map((p: any) => (
              <button key={p.id} onClick={() => setPartyId(p.id)}
                className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors", partyId === p.id ? "bg-primary/10 text-primary ring-1 ring-primary/20" : "hover:bg-primary/[0.05]")}>
                <span className="truncate">{p.name}</span>
                <span className="text-xs text-muted-foreground">{formatMoney(p.balance ?? p.totalSpent ?? 0)}</span>
              </button>
            ))}
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Ledger Entries</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {!partyId ? <EmptyState icon={<BookOpen />} title="Select a party" description="Choose a customer or supplier to view their ledger." />
              : entries.length === 0 ? <EmptyState icon={<BookOpen />} title="No entries" description="No transactions recorded yet." />
              : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-white/10 text-left text-xs uppercase text-muted-foreground"><th className="py-2">Date</th><th>Description</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Balance</th></tr></thead>
                  <tbody>{entries.map((e: any) => (
                    <tr key={e.id} className="border-b border-white/5"><td className="py-2">{formatDate(e.date)}</td><td>{e.description}</td><td className="text-right text-destructive">{e.debit ? formatMoney(e.debit) : "—"}</td><td className="text-right text-success">{e.credit ? formatMoney(e.credit) : "—"}</td><td className="text-right font-medium">{formatMoney(e.balance)}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2"><Scale className="size-4 text-primary" /><GlassCardTitle>Trial Balance</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {jLoad ? <Skeleton className="h-64" /> : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-white/10 text-left text-xs uppercase text-muted-foreground"><th className="py-2">Account</th><th className="text-right">Debit</th><th className="text-right">Credit</th></tr></thead>
                  <tbody>
                    {trial.map((t: any) => (
                      <tr key={t.code} className="border-b border-white/5"><td className="py-2"><span className="text-muted-foreground">{t.code}</span> {t.name}</td><td className="text-right">{t.debit ? formatMoney(t.debit) : "—"}</td><td className="text-right">{t.credit ? formatMoney(t.credit) : "—"}</td></tr>
                    ))}
                    <tr className="font-bold"><td className="py-2">Total</td><td className="text-right">{formatMoney(totalDr)}</td><td className="text-right">{formatMoney(totalCr)}</td></tr>
                  </tbody>
                </table>
              )}
            </GlassCardContent>
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Journal Entries</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {jLoad ? <Skeleton className="h-64" /> : journal.length === 0 ? <EmptyState icon={<BookOpen />} title="No journal entries" /> : (
                <div className="space-y-3">
                  {journal.map((j: any) => (
                    <div key={j.id} className="rounded-xl glass-1 p-3">
                      <div className="flex items-center justify-between text-sm"><span className="font-medium">{j.reference}</span><span className="text-xs text-muted-foreground">{formatDate(j.date)}</span></div>
                      <p className="text-xs text-muted-foreground">{j.description}</p>
                      <div className="mt-2 space-y-0.5 text-xs">
                        {j.lines.map((l: any) => (
                          <div key={l.id} className="flex justify-between"><span className={l.debit ? "" : "pl-4 text-muted-foreground"}>{l.account.code} {l.account.name}</span><span>{l.debit ? `Dr ${formatMoney(l.debit)}` : `Cr ${formatMoney(l.credit)}`}</span></div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
