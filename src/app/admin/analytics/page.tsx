"use client";

import * as React from "react";
import useSWR from "swr";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { RevenueBarChart, TrendLineChart, ProductBarChart, ForecastChart, CategoryPieChart } from "@/components/charts/charts-lazy";
import { Skeleton, Badge } from "@/components/ui/primitives";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassSelect } from "@/components/glass/glass-input";
import { cn, formatMoney } from "@/lib/utils";
import { downloadReportPDF } from "@/lib/pdf";
import { apiPost } from "@/hooks/use-api";
import { toast } from "sonner";
import Link from "next/link";
import { Download, TrendingUp, TrendingDown, Users, Package, LineChart, Boxes, FileText, Check, Mail } from "lucide-react";

const RANGES = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

const TABS = [
  { key: "overview", label: "Overview", icon: LineChart },
  { key: "forecast", label: "Forecast", icon: TrendingUp },
  { key: "inventory", label: "Inventory Demand", icon: Boxes },
  { key: "cohorts", label: "Customer Cohorts", icon: Users },
  { key: "rfm", label: "Segments (RFM)", icon: Users },
  { key: "products", label: "Product Performance", icon: Package },
];

const URGENCY: Record<string, any> = { critical: "destructive", soon: "warning", ok: "muted" };
const SEGMENT_COLOR: Record<string, string> = {
  "Champions": "hsl(243 75% 59%)", "Loyal": "hsl(255 70% 62%)", "New / Promising": "hsl(199 89% 48%)",
  "Needs Attention": "hsl(38 92% 50%)", "At Risk": "hsl(25 95% 53%)", "Hibernating": "hsl(215 20% 55%)", "Lost": "hsl(0 72% 51%)",
};

/** Colour a retention % cell — deeper indigo = better retention. */
function retentionBg(v: number | null) {
  if (v === null) return "transparent";
  const a = Math.max(0.06, Math.min(0.85, v / 100));
  return `hsl(243 75% 59% / ${a})`;
}

export default function AnalyticsPage() {
  const [tab, setTab] = React.useState("overview");
  const [range, setRange] = React.useState("monthly");
  const { data, isLoading } = useSWR(`/api/analytics?range=${range}`);
  const series = data?.data?.series ?? [];
  const products = data?.data?.productPerformance ?? [];

  // Advanced datasets (loaded once, independent of the range toggle).
  const { data: adv, isLoading: advLoading } = useSWR("/api/analytics/advanced?type=all");
  const forecast = adv?.data?.forecast;
  const cohorts = adv?.data?.cohorts;
  const perf = adv?.data?.products;

  // Lazy-load the heavier datasets only when their tab is opened.
  const { data: invRes, isLoading: invLoading, mutate: mutateInv } = useSWR(tab === "inventory" ? "/api/analytics/advanced?type=inventory" : null);
  const inv = invRes?.data;
  const { data: rfmRes, isLoading: rfmLoading } = useSWR(tab === "rfm" ? "/api/analytics/advanced?type=rfm" : null);
  const rfm = rfmRes?.data;

  // --- Purchase-order auto-draft from reorder suggestions ---
  const { data: supRes } = useSWR(tab === "inventory" ? "/api/suppliers" : null);
  const suppliers = supRes?.data ?? [];
  const [selected, setSelected] = React.useState<Record<string, number>>({}); // productId -> qty
  const [poSupplier, setPoSupplier] = React.useState("");
  const [drafting, setDrafting] = React.useState(false);
  const [draftedPo, setDraftedPo] = React.useState<any>(null);
  const [draftedGroups, setDraftedGroups] = React.useState<any>(null); // { drafts, unassigned }

  function toggleRow(r: any) {
    setSelected((s) => {
      const n = { ...s };
      if (n[r.id] !== undefined) delete n[r.id];
      else n[r.id] = r.suggestedQty;
      return n;
    });
  }
  function selectAll(rows: any[]) {
    const allSelected = rows.every((r) => selected[r.id] !== undefined);
    if (allSelected) setSelected({});
    else setSelected(Object.fromEntries(rows.map((r) => [r.id, r.suggestedQty])));
  }
  const selectedIds = Object.keys(selected);
  const selectedCost = inv ? (inv.suggestions as any[]).filter((r) => selected[r.id] !== undefined).reduce((s, r) => s + (selected[r.id] || 0) * r.unitCost, 0) : 0;

  function selectedItems() {
    return selectedIds.map((id) => ({ productId: id, quantity: selected[id] })).filter((i) => i.quantity > 0);
  }

  async function draftPo() {
    if (!poSupplier) { toast.error("Choose a supplier for the purchase order."); return; }
    const items = selectedItems();
    if (!items.length) { toast.error("Select at least one product."); return; }
    setDrafting(true);
    const res = await apiPost<any>("/api/purchase-orders/autodraft", { supplierId: poSupplier, items });
    setDrafting(false);
    if (res) {
      toast.success(`Draft ${res.poNumber} created`);
      setDraftedPo(res);
      setSelected({});
      mutateInv();
    }
  }

  // Auto-group the selected items by each product's preferred supplier → one draft per supplier.
  async function draftGrouped() {
    const items = selectedItems();
    if (!items.length) { toast.error("Select at least one product."); return; }
    setDrafting(true);
    const res = await apiPost<any>("/api/purchase-orders/autodraft", { groupBySupplier: true, items });
    setDrafting(false);
    if (res) {
      const n = res.drafts?.length ?? 0;
      toast.success(n ? `${n} draft PO${n === 1 ? "" : "s"} created by supplier` : "No preferred suppliers set on the selected products");
      setDraftedGroups(res);
      setSelected({});
      mutateInv();
    }
  }

  const [digesting, setDigesting] = React.useState(false);
  async function sendDigest() {
    setDigesting(true);
    const res = await apiPost<any>("/api/purchase-orders/reorder-digest", { force: true });
    setDigesting(false);
    if (res) {
      if (!res.sent) toast.info("Nothing to send — no reorders needed.");
      else if (res.demo) toast.success(`Digest generated for ${res.to} (demo mode — set SMTP to email live)`);
      else if (res.emailed) toast.success(`Reorder digest emailed to ${res.to}`);
      else toast.warning("Digest built but no recipient configured.");
    }
  }

  function exportPdf() {
    const totalRev = series.reduce((s: number, r: any) => s + (r.revenue || 0), 0);
    const totalExp = series.reduce((s: number, r: any) => s + (r.expenses || 0), 0);
    const totalProfit = series.reduce((s: number, r: any) => s + (r.profit || 0), 0);
    const totalOrders = series.reduce((s: number, r: any) => s + (r.orders || 0), 0);
    downloadReportPDF({
      title: "Sales & Performance Report",
      subtitle: `Period: ${range.charAt(0).toUpperCase() + range.slice(1)} · generated for management review`,
      meta: [
        { label: "Total Revenue", value: formatMoney(totalRev * 100) },
        { label: "Total Expenses", value: formatMoney(totalExp * 100) },
        { label: "Net Profit", value: formatMoney(totalProfit * 100) },
        { label: "Orders", value: String(totalOrders) },
      ],
      columns: [
        { header: "Period" }, { header: "Revenue", align: "right" }, { header: "Expenses", align: "right" },
        { header: "Profit", align: "right" }, { header: "Orders", align: "right" }, { header: "New Customers", align: "right" },
      ],
      rows: series.map((r: any) => [
        r.label, formatMoney((r.revenue || 0) * 100), formatMoney((r.expenses || 0) * 100),
        formatMoney((r.profit || 0) * 100), String(r.orders || 0), String(r.customers || 0),
      ]),
      summary: [
        { label: "Total Revenue", value: formatMoney(totalRev * 100) },
        { label: "Net Profit", value: formatMoney(totalProfit * 100) },
      ],
    });
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<LineChart />}
        title="Analytics"
        description="Sales, forecasting, customer cohorts & product performance"
        action={
          tab === "overview" ? (
            <div className="flex items-center gap-2">
              <div className="flex gap-1 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-1 shadow-sm">
                {RANGES.map((r) => (
                  <button key={r.key} onClick={() => setRange(r.key)}
                    className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition-all", range === r.key ? "bg-primary text-white shadow-[0_1px_2px_rgba(79,70,229,0.4)]" : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground")}>
                    {r.label}
                  </button>
                ))}
              </div>
              <GlassButton variant="secondary" onClick={exportPdf} disabled={!series.length}><Download className="size-4" /> Export PDF</GlassButton>
            </div>
          ) : undefined
        }
      />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={cn("inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all",
                tab === t.key ? "bg-primary text-white shadow-[0_2px_8px_-2px_rgba(79,70,229,0.5)]" : "border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-muted-foreground hover:border-primary/30 hover:text-foreground")}>
              <Icon className="size-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* ---------------- OVERVIEW ---------------- */}
      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <GlassCard className="lg:col-span-2">
            <GlassCardHeader><GlassCardTitle>Revenue · Expenses · Profit (Rs)</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>{isLoading ? <Skeleton className="h-[320px]" /> : <RevenueBarChart data={series} />}</GlassCardContent>
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Sales & Customer Growth</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {isLoading ? <Skeleton className="h-[300px]" /> : (
                <TrendLineChart data={series} keys={[
                  { key: "orders", color: "#4F46E5", label: "Orders" },
                  { key: "customers", color: "#0EA5E9", label: "New Customers" },
                ]} />
              )}
            </GlassCardContent>
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Profit Trend (Rs)</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {isLoading ? <Skeleton className="h-[300px]" /> : (
                <TrendLineChart data={series} keys={[{ key: "profit", color: "#8B5CF6", label: "Profit" }, { key: "revenue", color: "#4F46E5", label: "Revenue" }]} />
              )}
            </GlassCardContent>
          </GlassCard>
          <GlassCard className="lg:col-span-2">
            <GlassCardHeader><GlassCardTitle>Product Performance (units sold)</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>{isLoading ? <Skeleton className="h-[300px]" /> : <ProductBarChart data={products} />}</GlassCardContent>
          </GlassCard>
        </div>
      )}

      {/* ---------------- FORECAST ---------------- */}
      {tab === "forecast" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <GlassCard className="p-5">
              <p className="text-xs text-muted-foreground">Projected next month</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{forecast ? formatMoney(forecast.projectedNextMonth * 100) : "—"}</p>
            </GlassCard>
            <GlassCard className="p-5">
              <p className="text-xs text-muted-foreground">Forecast trend</p>
              <p className={cn("mt-1 flex items-center gap-1.5 text-2xl font-bold", forecast?.trend === "up" ? "text-success" : "text-destructive")}>
                {forecast ? (<>{forecast.trend === "up" ? <TrendingUp className="size-6" /> : <TrendingDown className="size-6" />}{forecast.monthlyGrowthPct > 0 ? "+" : ""}{forecast.monthlyGrowthPct}%</>) : "—"}
              </p>
            </GlassCard>
            <GlassCard className="p-5">
              <p className="text-xs text-muted-foreground">Projected next {forecast?.aheadMonths ?? 3} months</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{forecast ? formatMoney(forecast.projectedAheadTotal * 100) : "—"}</p>
            </GlassCard>
          </div>
          <GlassCard>
            <GlassCardHeader>
              <GlassCardTitle>Revenue Forecast · next {forecast?.aheadMonths ?? 3} months</GlassCardTitle>
            </GlassCardHeader>
            <GlassCardContent>
              {advLoading || !forecast ? <Skeleton className="h-[320px]" /> : <ForecastChart data={forecast.points} />}
              <p className="mt-3 text-xs text-muted-foreground">
                Projection uses linear regression on the last 12 months of combined online + POS revenue.
                The shaded band shows an estimated range (±1.5σ of the trend residuals). Dashed line = forecast.
              </p>
            </GlassCardContent>
          </GlassCard>
        </div>
      )}

      {/* ---------------- COHORTS ---------------- */}
      {tab === "cohorts" && (
        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Customer Retention by Cohort</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {advLoading || !cohorts ? <Skeleton className="h-64" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-separate border-spacing-1 text-center text-xs">
                    <thead>
                      <tr className="text-muted-foreground">
                        <th className="p-2 text-left font-medium">Cohort</th>
                        <th className="p-2 font-medium">Size</th>
                        {Array.from({ length: cohorts.months }).map((_, i) => (
                          <th key={i} className="p-2 font-medium">M{i}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {cohorts.cohorts.map((row: any) => (
                        <tr key={row.cohort}>
                          <td className="p-2 text-left font-medium text-foreground">{row.cohort}</td>
                          <td className="p-2 text-muted-foreground">{row.size}</td>
                          {row.retention.map((v: number | null, i: number) => (
                            <td key={i} className="rounded-md p-2 tabular-nums" style={{ background: retentionBg(v), color: v && v >= 45 ? "#fff" : "#cbd5e1" }}>
                              {v === null ? "" : `${v}%`}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Each row is customers grouped by their first-order month. Columns show the % who ordered again
                    in month 0, 1, 2… (M0 is always 100%). Deeper indigo = stronger retention.
                  </p>
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>New vs Returning Customers</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {advLoading || !cohorts ? <Skeleton className="h-[300px]" /> : (
                <TrendLineChart data={cohorts.newVsReturning} keys={[
                  { key: "newC", color: "#0EA5E9", label: "New" },
                  { key: "returning", color: "#4F46E5", label: "Returning" },
                ]} />
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      )}

      {/* ---------------- PRODUCTS ---------------- */}
      {tab === "products" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard>
              <GlassCardHeader><GlassCardTitle>Revenue by Category (Rs)</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>{advLoading || !perf ? <Skeleton className="h-[300px]" /> : <CategoryPieChart data={perf.byCategory} />}</GlassCardContent>
            </GlassCard>
            <GlassCard>
              <GlassCardHeader><GlassCardTitle className="flex items-center gap-2"><Boxes className="size-4 text-warning" /> Dead / Slow Stock</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {advLoading || !perf ? <Skeleton className="h-52" /> : perf.deadStock.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No dead stock — inventory is moving well. 🎉</p>
                ) : (
                  <div className="space-y-2">
                    {perf.deadStock.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] p-2.5 text-sm">
                        <span className="truncate font-medium">{p.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{p.stock} in stock · {p.units} sold</span>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCardContent>
            </GlassCard>
          </div>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Top Products by Revenue & Margin</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {advLoading || !perf ? <Skeleton className="h-72" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3 font-medium">Product</th>
                        <th className="py-2 px-3 font-medium">Category</th>
                        <th className="py-2 px-3 text-right font-medium">Units</th>
                        <th className="py-2 px-3 text-right font-medium">Revenue</th>
                        <th className="py-2 px-3 text-right font-medium">Margin</th>
                        <th className="py-2 px-3 text-right font-medium">Margin %</th>
                        <th className="py-2 pl-3 text-right font-medium">Rev. share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perf.topByRevenue.map((p: any) => (
                        <tr key={p.id} className="border-b border-white/5">
                          <td className="py-2.5 pr-3 font-medium">{p.name}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{p.category}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{p.units}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatMoney(p.revenue * 100)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatMoney(p.margin * 100)}</td>
                          <td className="py-2.5 px-3 text-right">
                            <Badge variant={p.marginPct >= 30 ? "success" : p.marginPct >= 15 ? "warning" : "muted"}>{p.marginPct}%</Badge>
                          </td>
                          <td className="py-2.5 pl-3 text-right tabular-nums text-muted-foreground">{p.sharePct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      )}

      {/* ---------------- INVENTORY DEMAND ---------------- */}
      {tab === "inventory" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Products needing reorder</p><p className="mt-1 text-2xl font-bold tabular-nums">{inv ? inv.counts.needsReorder : "—"}</p></GlassCard>
            <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Critical (stock out ≤ lead time)</p><p className={cn("mt-1 text-2xl font-bold tabular-nums", inv?.counts.critical ? "text-destructive" : "")}>{inv ? inv.counts.critical : "—"}</p></GlassCard>
            <GlassCard className="p-5"><p className="text-xs text-muted-foreground">Est. reorder cost</p><p className="mt-1 text-2xl font-bold tabular-nums">{inv ? formatMoney(inv.totalReorderCost) : "—"}</p></GlassCard>
          </div>
          <GlassCard>
            <GlassCardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <GlassCardTitle>Reorder Suggestions</GlassCardTitle>
              <div className="flex items-center gap-3">
                <GlassButton size="sm" variant="secondary" loading={digesting} onClick={sendDigest}><Mail className="size-4" /> Email digest now</GlassButton>
                <Link href="/admin/purchase-orders" className="text-sm text-primary hover:underline">Purchase orders →</Link>
              </div>
            </GlassCardHeader>
            <GlassCardContent>
              {invLoading || !inv ? <Skeleton className="h-52" /> : inv.suggestions.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No reorders needed right now — every product has enough cover for its lead time. 🎉</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="w-10 py-2 pr-2">
                            <input type="checkbox" aria-label="Select all"
                              checked={inv.suggestions.length > 0 && inv.suggestions.every((r: any) => selected[r.id] !== undefined)}
                              onChange={() => selectAll(inv.suggestions)}
                              className="size-4 cursor-pointer accent-[hsl(var(--primary))]" />
                          </th>
                          <th className="py-2 pr-3 font-medium">Product</th>
                          <th className="py-2 px-3 text-right font-medium">In stock</th>
                          <th className="py-2 px-3 text-right font-medium">Velocity/day</th>
                          <th className="py-2 px-3 text-right font-medium">Days cover</th>
                          <th className="py-2 px-3 text-right font-medium">Order qty</th>
                          <th className="py-2 px-3 text-right font-medium">Cost</th>
                          <th className="py-2 pl-3 text-right font-medium">Urgency</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inv.suggestions.map((r: any) => {
                          const isSel = selected[r.id] !== undefined;
                          const qty = isSel ? selected[r.id] : r.suggestedQty;
                          return (
                            <tr key={r.id} className={cn("border-b border-white/5", isSel && "bg-primary/[0.05]")}>
                              <td className="py-2.5 pr-2"><input type="checkbox" checked={isSel} onChange={() => toggleRow(r)} className="size-4 cursor-pointer accent-[hsl(var(--primary))]" /></td>
                              <td className="py-2.5 pr-3"><span className="font-medium">{r.name}</span><span className="ml-2 text-xs text-muted-foreground">{r.category}</span></td>
                              <td className="py-2.5 px-3 text-right tabular-nums">{r.stock}</td>
                              <td className="py-2.5 px-3 text-right tabular-nums">{r.velocity}</td>
                              <td className="py-2.5 px-3 text-right tabular-nums">{r.daysOfCover ?? "∞"}</td>
                              <td className="py-2.5 px-3 text-right">
                                {isSel ? (
                                  <input type="number" min={1} value={selected[r.id]}
                                    onChange={(e) => setSelected((s) => ({ ...s, [r.id]: Math.max(1, parseInt(e.target.value || "1", 10)) }))}
                                    className="h-8 w-20 rounded-md border border-white/10 bg-white/[0.04] px-2 text-right text-sm outline-none focus:ring-2 focus:ring-primary/30" />
                                ) : (
                                  <span className="font-semibold tabular-nums text-primary">+{r.suggestedQty}</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{formatMoney(qty * r.unitCost)}</td>
                              <td className="py-2.5 pl-3 text-right"><Badge variant={URGENCY[r.urgency]}>{r.urgency}</Badge></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Suggestions assume a {inv.leadDays}-day supplier lead time and a {inv.coverDays}-day stock cover target.
                    Velocity = units sold per day over the last {inv.windowDays} days.
                  </p>

                  {/* Draft-PO action bar */}
                  {selectedIds.length > 0 && (
                    <div className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/[0.06] p-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium">{selectedIds.length} selected · {formatMoney(selectedCost)}</span>
                        <GlassButton size="sm" variant="secondary" loading={drafting} onClick={draftGrouped} className="ml-auto">
                          <Boxes className="size-4" /> Auto-draft by preferred supplier
                        </GlassButton>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                        <span className="text-xs text-muted-foreground">…or one PO for a single supplier:</span>
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                          <GlassSelect value={poSupplier} onChange={(e) => setPoSupplier(e.target.value)} className="h-10 w-52">
                            <option value="">Choose supplier…</option>
                            {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </GlassSelect>
                          <GlassButton size="sm" loading={drafting} onClick={draftPo}><FileText className="size-4" /> Draft one PO</GlassButton>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </GlassCardContent>
          </GlassCard>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Fastest Movers</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {invLoading || !inv ? <Skeleton className="h-40" /> : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {inv.fastMovers.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] p-2.5 text-sm">
                      <span className="truncate font-medium">{r.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{r.velocity}/day · {r.daysOfCover ?? "∞"}d cover</span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      )}

      {/* Drafted-PO confirmation modal */}
      <GlassModal
        open={!!draftedPo}
        onOpenChange={() => setDraftedPo(null)}
        title="Draft purchase order created"
        size="md"
        footer={
          <>
            <GlassButton variant="ghost" onClick={() => setDraftedPo(null)}>Close</GlassButton>
            <Link href="/admin/purchase-orders"><GlassButton><FileText className="size-4" /> Review & confirm</GlassButton></Link>
          </>
        }
      >
        {draftedPo && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl bg-success/10 p-3 text-sm">
              <span className="grid size-9 place-items-center rounded-full bg-success/20 text-success"><Check className="size-5" /></span>
              <div>
                <p className="font-semibold">{draftedPo.poNumber} · {draftedPo.supplier?.name}</p>
                <p className="text-xs text-muted-foreground">Saved as a DRAFT — review and confirm it in Purchase Orders.</p>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 p-3 text-sm">
              {draftedPo.items?.map((i: any) => (
                <div key={i.id} className="flex justify-between py-1"><span className="text-muted-foreground">{i.quantity} × unit</span><span className="tabular-nums">{formatMoney(Number(i.total))}</span></div>
              ))}
              <div className="mt-2 flex justify-between border-t border-white/10 pt-2 font-bold"><span>Total (incl. tax)</span><span className="tabular-nums text-primary">{formatMoney(Number(draftedPo.total))}</span></div>
            </div>
          </div>
        )}
      </GlassModal>

      {/* Grouped-draft (by preferred supplier) modal */}
      <GlassModal
        open={!!draftedGroups}
        onOpenChange={() => setDraftedGroups(null)}
        title="Purchase orders drafted by supplier"
        size="md"
        footer={
          <>
            <GlassButton variant="ghost" onClick={() => setDraftedGroups(null)}>Close</GlassButton>
            <Link href="/admin/purchase-orders"><GlassButton><FileText className="size-4" /> Review & confirm</GlassButton></Link>
          </>
        }
      >
        {draftedGroups && (
          <div className="space-y-3">
            {draftedGroups.drafts?.length ? draftedGroups.drafts.map((po: any) => (
              <div key={po.id} className="flex items-center justify-between rounded-xl bg-white/[0.03] p-3 text-sm">
                <div>
                  <p className="font-semibold">{po.poNumber} · {po.supplier?.name}</p>
                  <p className="text-xs text-muted-foreground">{po.items?.length} item{po.items?.length === 1 ? "" : "s"} · DRAFT</p>
                </div>
                <span className="font-bold tabular-nums text-primary">{formatMoney(Number(po.total))}</span>
              </div>
            )) : (
              <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning">None of the selected products have a preferred supplier set. Set one on each product, or use “Draft one PO”.</p>
            )}
            {draftedGroups.unassigned?.length > 0 && (
              <div className="rounded-xl border border-warning/30 bg-warning/[0.06] p-3 text-xs text-muted-foreground">
                <p className="font-medium text-warning">Skipped (no preferred supplier):</p>
                <p className="mt-1">{draftedGroups.unassigned.map((u: any) => u.name).join(", ")}</p>
              </div>
            )}
          </div>
        )}
      </GlassModal>

      {/* ---------------- RFM SEGMENTS ---------------- */}
      {tab === "rfm" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard>
              <GlassCardHeader><GlassCardTitle>Customer Segments (RFM)</GlassCardTitle></GlassCardHeader>
              <GlassCardContent>
                {rfmLoading || !rfm ? <Skeleton className="h-64" /> : (
                  <div className="space-y-2.5">
                    {rfm.segments.map((s: any) => (
                      <div key={s.segment}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 font-medium">
                            <span className="inline-block size-2.5 rounded-full" style={{ background: SEGMENT_COLOR[s.segment] ?? "#64748b" }} />
                            {s.segment}
                          </span>
                          <span className="text-muted-foreground">{s.count} · {formatMoney(s.avgValue)} avg</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full" style={{ width: `${s.revenueShare}%`, background: SEGMENT_COLOR[s.segment] ?? "#64748b" }} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{s.revenueShare}% of revenue</p>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCardContent>
            </GlassCard>
            <GlassCard>
              <GlassCardHeader><GlassCardTitle>What the segments mean</GlassCardTitle></GlassCardHeader>
              <GlassCardContent className="space-y-2 text-xs text-muted-foreground">
                <p><b className="text-foreground">Champions</b> — recent, frequent, high spend. Reward & upsell.</p>
                <p><b className="text-foreground">Loyal</b> — consistent repeat buyers. Nurture with perks.</p>
                <p><b className="text-foreground">New / Promising</b> — recent first-timers. Onboard & encourage a 2nd order.</p>
                <p><b className="text-foreground">At Risk</b> — used to buy a lot, gone quiet. Win-back campaign.</p>
                <p><b className="text-foreground">Hibernating / Lost</b> — long inactive. Re-engage or let go.</p>
                <p className="pt-1">Scoring: each customer is ranked 1–5 on <b>R</b>ecency, <b>F</b>requency and <b>M</b>onetary spend (by quintile).</p>
              </GlassCardContent>
            </GlassCard>
          </div>
          <GlassCard>
            <GlassCardHeader><GlassCardTitle>Top Customers by Value</GlassCardTitle></GlassCardHeader>
            <GlassCardContent>
              {rfmLoading || !rfm ? <Skeleton className="h-52" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3 font-medium">Customer</th>
                        <th className="py-2 px-3 font-medium">Segment</th>
                        <th className="py-2 px-3 text-right font-medium">Spent</th>
                        <th className="py-2 px-3 text-right font-medium">Orders</th>
                        <th className="py-2 px-3 text-right font-medium">Last order</th>
                        <th className="py-2 pl-3 text-right font-medium">RFM</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rfm.topCustomers.map((c: any) => (
                        <tr key={c.id} className="border-b border-white/5">
                          <td className="py-2.5 pr-3"><span className="font-medium">{c.name}</span>{c.email && <span className="ml-2 text-xs text-muted-foreground">{c.email}</span>}</td>
                          <td className="py-2.5 px-3"><span className="inline-flex items-center gap-1.5"><span className="inline-block size-2 rounded-full" style={{ background: SEGMENT_COLOR[c.segment] ?? "#64748b" }} />{c.segment}</span></td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatMoney(c.spent)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{c.orders}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">{c.recencyDays}d ago</td>
                          <td className="py-2.5 pl-3 text-right font-mono text-xs">{c.rfm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
