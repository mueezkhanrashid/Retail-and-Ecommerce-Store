"use client";

import * as React from "react";
import useSWR from "swr";
import { Calculator, TrendingUp, TrendingDown, Scale, Download, FileText } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { StatCard } from "@/components/admin/stat-card";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Skeleton, Badge } from "@/components/ui/primitives";
import { cn, formatMoney } from "@/lib/utils";
import { downloadReportPDF } from "@/lib/pdf";

function Row({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <div className={`flex justify-between py-2 ${bold ? "border-t border-white/10 font-bold" : "text-sm"}`}>
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">{formatMoney(value)}</span>
    </div>
  );
}

const PERIODS = [
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "last_30", label: "Last 30 Days" },
  { key: "this_year", label: "This Year" },
  { key: "all", label: "All Time" },
];

export default function AccountingPage() {
  const { data, isLoading } = useSWR("/api/accounting");
  const d = data?.data;

  // Real, period-scoped P&L.
  const [period, setPeriod] = React.useState("this_month");
  const { data: pnlRes, isLoading: pnlLoading } = useSWR(`/api/accounting/pnl?period=${period}`);
  const pnl = pnlRes?.data;

  function exportPnl() {
    if (!pnl) return;
    const L = pnl.lines;
    downloadReportPDF({
      title: "Profit & Loss Statement",
      subtitle: `Period: ${pnl.label}`,
      meta: [
        { label: "Net Sales", value: formatMoney(L.netSales) },
        { label: "Gross Profit", value: `${formatMoney(L.grossProfit)} (${L.grossMarginPct}%)` },
        { label: "Net Profit", value: `${formatMoney(L.netProfit)} (${L.netMarginPct}%)` },
      ],
      columns: [{ header: "Line item" }, { header: "Amount", align: "right" }],
      rows: [
        ["Gross Sales", formatMoney(L.grossSales)],
        ["Less: Discounts", "- " + formatMoney(L.discounts)],
        ["Net Sales", formatMoney(L.netSales)],
        ["Less: Cost of Goods Sold", "- " + formatMoney(L.cogs)],
        ["Gross Profit", formatMoney(L.grossProfit)],
        ...L.expenseByCategory.map((e: any) => [`  ${e.category}`, "- " + formatMoney(e.amount)]),
        ["Total Operating Expenses", "- " + formatMoney(L.operatingExpenses)],
        ["Net Profit", formatMoney(L.netProfit)],
      ],
      summary: [
        { label: "Gross Margin", value: `${L.grossMarginPct}%` },
        { label: "Net Margin", value: `${L.netMarginPct}%` },
      ],
    });
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Calculator />} title="Accounting" description="Profit & loss, balance sheet, cash flow & chart of accounts" />

      {/* ---------- Real Profit & Loss statement ---------- */}
      <GlassCard className="mb-6">
        <GlassCardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <GlassCardTitle className="flex items-center gap-2"><FileText className="size-5 text-primary" /> Profit &amp; Loss Statement</GlassCardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-1 shadow-sm">
              {PERIODS.map((p) => (
                <button key={p.key} onClick={() => setPeriod(p.key)}
                  className={cn("rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all", period === p.key ? "bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.4)]" : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground")}>
                  {p.label}
                </button>
              ))}
            </div>
            <GlassButton variant="secondary" size="sm" onClick={exportPnl} disabled={!pnl}><Download className="size-4" /> Export PDF</GlassButton>
          </div>
        </GlassCardHeader>
        <GlassCardContent>
          {pnlLoading || !pnl ? <Skeleton className="h-72" /> : (
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              {/* Statement */}
              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">For {pnl.label}</p>
                <Row label="Gross Sales" value={pnl.lines.grossSales} />
                <Row label="Less: Discounts" value={-pnl.lines.discounts} />
                <Row label="Net Sales" value={pnl.lines.netSales} bold />
                <Row label="Less: Cost of Goods Sold" value={-pnl.lines.cogs} />
                <div className="flex items-center justify-between border-t border-white/10 py-2 font-bold">
                  <span>Gross Profit</span>
                  <span className="flex items-center gap-2 tabular-nums">
                    <Badge variant={pnl.lines.grossMarginPct >= 30 ? "success" : "warning"}>{pnl.lines.grossMarginPct}%</Badge>
                    {formatMoney(pnl.lines.grossProfit)}
                  </span>
                </div>
                <p className="mb-1 mt-3 text-xs font-semibold uppercase text-warning">Operating Expenses</p>
                {pnl.lines.expenseByCategory.length === 0 ? (
                  <p className="py-1 text-sm text-muted-foreground">No expenses recorded this period.</p>
                ) : pnl.lines.expenseByCategory.map((e: any) => (
                  <Row key={e.category} label={e.category} value={-e.amount} />
                ))}
                <Row label="Total Operating Expenses" value={-pnl.lines.operatingExpenses} bold />
                <div className="mt-2 flex items-center justify-between rounded-xl bg-primary/10 px-3 py-3 text-lg font-bold ring-1 ring-primary/20">
                  <span>Net Profit</span>
                  <span className="flex items-center gap-2 tabular-nums">
                    <Badge variant={pnl.lines.netProfit >= 0 ? "success" : "destructive"}>{pnl.lines.netMarginPct}%</Badge>
                    <span className={pnl.lines.netProfit >= 0 ? "text-success" : "text-destructive"}>{formatMoney(pnl.lines.netProfit)}</span>
                  </span>
                </div>
              </div>

              {/* Summary side */}
              <div className="space-y-3">
                <div className="rounded-xl bg-white/[0.03] p-4">
                  <p className="text-xs text-muted-foreground">Net Profit</p>
                  <p className={cn("mt-1 flex items-center gap-2 text-2xl font-bold tabular-nums", pnl.lines.netProfit >= 0 ? "text-success" : "text-destructive")}>
                    {formatMoney(pnl.lines.netProfit)}
                    {pnl.netProfitDeltaPct !== null && (
                      <span className={cn("text-sm", pnl.netProfitDeltaPct >= 0 ? "text-success" : "text-destructive")}>
                        {pnl.netProfitDeltaPct >= 0 ? "▲" : "▼"} {Math.abs(pnl.netProfitDeltaPct)}%
                      </span>
                    )}
                  </p>
                  {pnl.netProfitDeltaPct !== null && <p className="mt-0.5 text-[11px] text-muted-foreground">vs previous period</p>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-muted-foreground">Gross margin</p><p className="mt-1 text-lg font-bold">{pnl.lines.grossMarginPct}%</p></div>
                  <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-muted-foreground">Net margin</p><p className="mt-1 text-lg font-bold">{pnl.lines.netMarginPct}%</p></div>
                  <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-muted-foreground">Units sold</p><p className="mt-1 text-lg font-bold tabular-nums">{pnl.unitsSold}</p></div>
                  <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-muted-foreground">Tax collected</p><p className="mt-1 text-lg font-bold tabular-nums">{formatMoney(pnl.lines.taxCollected)}</p></div>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  COGS is computed from the actual cost price of every unit sold (online + POS). Net margin =
                  net profit ÷ net sales.
                </p>
              </div>
            </div>
          )}
        </GlassCardContent>
      </GlassCard>

      {/* ---------- Existing high-level accounting ---------- */}
      {isLoading || !d ? (
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Revenue (all-time)" value={formatMoney(d.pnl.revenue)} icon={<TrendingUp />} accent="primary" />
            <StatCard label="Gross Profit" value={formatMoney(d.pnl.grossProfit)} icon={<TrendingUp />} accent="success" />
            <StatCard label="Expenses" value={formatMoney(d.pnl.expenses)} icon={<TrendingDown />} accent="warning" />
            <StatCard label="Net Profit" value={formatMoney(d.pnl.netProfit)} icon={<Scale />} accent={d.pnl.netProfit >= 0 ? "success" : "destructive"} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard>
              <GlassCardHeader><GlassCardTitle>Balance Sheet</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                <p className="mb-1 text-xs font-semibold uppercase text-primary">Assets</p>
                <Row label="Cash" value={d.balanceSheet.assets.cash} />
                <Row label="Inventory" value={d.balanceSheet.assets.inventory} />
                <Row label="Receivables" value={d.balanceSheet.assets.receivables} />
                <p className="mb-1 mt-3 text-xs font-semibold uppercase text-warning">Liabilities & Equity</p>
                <Row label="Payables" value={d.balanceSheet.liabilities.payables} />
                <Row label="Equity (Net Profit)" value={d.balanceSheet.equity} />
              </GlassCardContent>
            </GlassCard>

            <GlassCard>
              <GlassCardHeader><GlassCardTitle>Cash Flow</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                <Row label="Cash Inflow" value={d.cashFlow.inflow} />
                <Row label="Cash Outflow" value={d.cashFlow.outflow} />
                <Row label="Net Cash Flow" value={d.cashFlow.net} bold />
              </GlassCardContent>
            </GlassCard>

            <GlassCard className="lg:col-span-2">
              <GlassCardHeader><GlassCardTitle>Chart of Accounts</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                <div className="space-y-1">
                  {d.accounts.map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
                      <span><span className="text-muted-foreground">{a.code}</span> · {a.name}</span>
                      <span className="text-xs text-muted-foreground">{a.type}</span>
                    </div>
                  ))}
                </div>
              </GlassCardContent>
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
}
