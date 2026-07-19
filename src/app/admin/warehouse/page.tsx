"use client";

import * as React from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Database, RefreshCw, Boxes, Table2, Layers, TrendingUp, Users, Package, Truck, CalendarDays, History } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { StatCard } from "@/components/admin/stat-card";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const rs = (paisa: number) => formatMoney(Number(paisa || 0));

/** Renders a curated OLAP result set as a compact table, formatting money columns. */
function OlapTable({ block }: { block: { title: string; description: string; rows: any[] } }) {
  const rows = block?.rows ?? [];
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const moneyCols = new Set(["revenue", "profit", "monetary", "spend", "running_total", "price"]);
  return (
    <GlassCard>
      <GlassCardHeader>
        <GlassCardTitle>{block.title}</GlassCardTitle>
        <p className="text-xs text-muted-foreground">{block.description}</p>
      </GlassCardHeader>
      <GlassCardContent>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No data — run the ETL to build the warehouse.</p>
        ) : (
          <div className="max-h-80 overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[hsl(230_30%_12%)]/80 text-left text-xs uppercase tracking-wider text-muted-foreground backdrop-blur">
                  {cols.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold">{c.replace(/_/g, " ")}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-white/5 hover:bg-primary/[0.05]">
                    {cols.map((c) => (
                      <td key={c} className="whitespace-nowrap px-3 py-2 tabular-nums">
                        {c === "abc_class" ? <Badge variant={r[c] === "A" ? "success" : r[c] === "B" ? "warning" : "muted"}>{r[c]}</Badge>
                          : c === "is_current" ? (r[c] ? <Badge variant="success">current</Badge> : <Badge variant="muted">expired</Badge>)
                          : moneyCols.has(c) ? rs(r[c])
                          : c.endsWith("_pct") && r[c] != null ? `${r[c]}%`
                          : String(r[c] ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCardContent>
    </GlassCard>
  );
}

const DIM_ICONS: Record<string, any> = {
  dim_date: CalendarDays, dim_product: Package, dim_customer: Users, dim_branch: Boxes, dim_supplier: Truck, dim_channel: Layers,
  fact_sales: Table2, fact_purchases: Table2, agg_sales_monthly: Layers,
};

export default function WarehousePage() {
  const { data, isLoading, mutate } = useSWR("/api/warehouse");
  const [refreshing, setRefreshing] = React.useState(false);
  const res = data?.data;
  const built = res?.built;
  const summary = res?.summary;
  const olap = res?.olap ?? {};

  async function refresh() {
    setRefreshing(true);
    const r = await apiPost("/api/warehouse/refresh", {});
    setRefreshing(false);
    if (r) { toast.success("Warehouse rebuilt", { description: r.log }); mutate(); }
  }

  const order = ["categoryRollup", "monthlyTrend", "channelCube", "topProducts", "abcAnalysis", "rfm", "supplierSpend", "dayType", "priceScd2"];

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Database />}
        eyebrow="ADBMS · OLAP"
        title="Data Warehouse"
        description="Kimball star schema · dimensional model · OLAP analytics from the ETL pipeline"
        action={<GlassButton onClick={refresh} loading={refreshing}><RefreshCw className="size-4" /> Refresh ETL</GlassButton>}
      />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      ) : !built ? (
        <GlassCard className="p-6">
          <EmptyState icon={<Database />} title="Warehouse not built yet"
            description="Run the ETL to extract from the operational database and load the star schema."
            action={<GlassButton onClick={refresh} loading={refreshing}><RefreshCw className="size-4" /> Build warehouse</GlassButton>} />
        </GlassCard>
      ) : (
        <>
          {/* Grand totals */}
          <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Fact rows (sales)" value={String(summary.grand.fact_rows)} icon={<Table2 />} accent="primary" hint="transaction-line grain" />
            <StatCard label="Total units" value={String(summary.grand.units)} icon={<Boxes />} accent="secondary" />
            <StatCard label="Warehouse revenue" value={rs(summary.grand.revenue)} icon={<TrendingUp />} accent="success" />
            <StatCard label="Warehouse profit" value={rs(summary.grand.profit)} icon={<TrendingUp />} accent="warning" />
          </div>

          {/* Schema table counts */}
          <GlassCard className="mt-6">
            <GlassCardHeader className="flex flex-row items-center justify-between">
              <GlassCardTitle>Star schema tables</GlassCardTitle>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><History className="size-3.5" /> Last ETL: {summary.lastModified ? formatDate(summary.lastModified) : "—"}</span>
            </GlassCardHeader>
            <GlassCardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {Object.entries(summary.counts).map(([t, n]: any) => {
                  const Icon = DIM_ICONS[t] || Table2;
                  const isFact = t.startsWith("fact") || t.startsWith("agg");
                  return (
                    <div key={t} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Icon className={cnClass(isFact)} /> {t}
                      </div>
                      <p className="text-lg font-bold tabular-nums">{n}</p>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{isFact ? "fact/agg" : "dimension"} · rows</p>
                    </div>
                  );
                })}
              </div>
            </GlassCardContent>
          </GlassCard>

          {/* OLAP result sets */}
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {order.filter((k) => olap[k]).map((k) => <OlapTable key={k} block={olap[k]} />)}
          </div>
        </>
      )}
    </div>
  );
}

function cnClass(isFact: boolean) {
  return isFact ? "size-4 text-primary" : "size-4 text-secondary";
}
