"use client";

import * as React from "react";
import useSWR from "swr";
import { TrendingUp, TrendingDown, Minus, Award, Clock, PackageCheck } from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";

function ratingVariant(r: number): any {
  if (r >= 85) return "success";
  if (r >= 70) return "secondary";
  if (r >= 50) return "warning";
  return "destructive";
}

function pct(v: number | null) {
  return v == null ? "—" : `${v}%`;
}

function TrendPill({ trend, change }: { trend: string | null; change: number | null }) {
  if (!trend || change == null) return <span className="text-xs text-muted-foreground">—</span>;
  const up = trend === "up";
  const flat = trend === "flat";
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  // For cost, DOWN is good (green), UP is bad (amber/red).
  const color = flat ? "text-muted-foreground" : up ? "text-warning" : "text-success";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${color}`}>
      <Icon className="size-3.5" /> {change > 0 ? "+" : ""}{change}%
    </span>
  );
}

export function SupplierScorecard() {
  const { data, isLoading } = useSWR("/api/suppliers/scorecard");
  const rows: any[] = data?.data ?? [];

  if (isLoading) return <div className="mb-6 rounded-2xl glass-1 p-6 text-sm text-muted-foreground">Loading supplier scorecard…</div>;
  if (!rows.length) return null;

  const ranked = [...rows].sort((a, b) => b.rating - a.rating);
  const best = ranked[0];

  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-center gap-2">
        <Award className="size-4 text-primary" />
        <h2 className="text-sm font-semibold">Supplier Performance Scorecard</h2>
        {best && best.rating >= 50 && (
          <span className="text-xs text-muted-foreground">· Top rated: <strong className="text-foreground">{best.name}</strong></span>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl border border-white/10">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs text-muted-foreground">
            <tr>
              <th className="p-3 text-left font-medium">Supplier</th>
              <th className="p-3 text-right font-medium"><span className="inline-flex items-center gap-1"><Clock className="size-3" /> On-time</span></th>
              <th className="p-3 text-right font-medium"><span className="inline-flex items-center gap-1"><PackageCheck className="size-3" /> Fill rate</span></th>
              <th className="p-3 text-right font-medium">Avg lead</th>
              <th className="p-3 text-right font-medium">Price trend</th>
              <th className="p-3 text-right font-medium">Spend</th>
              <th className="p-3 text-right font-medium">POs</th>
              <th className="p-3 text-right font-medium">Rating</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr key={r.supplierId} className="border-t border-white/5">
                <td className="p-3 font-medium">{r.name}</td>
                <td className="p-3 text-right">{pct(r.onTimePct)}</td>
                <td className="p-3 text-right">{pct(r.fillRatePct)}</td>
                <td className="p-3 text-right">{r.avgLeadDays == null ? "—" : `${r.avgLeadDays}d`}</td>
                <td className="p-3 text-right"><TrendPill trend={r.priceTrend} change={r.priceChangePct} /></td>
                <td className="p-3 text-right">{formatMoney(r.totalSpend)}</td>
                <td className="p-3 text-right">{r.receivedPoCount}/{r.poCount}{r.openPoCount ? <span className="text-warning"> ({r.openPoCount} open)</span> : null}</td>
                <td className="p-3 text-right"><Badge variant={ratingVariant(r.rating)}>{r.rating}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Rating = 50% on-time · 35% fill-rate · 15% price stability. Price trend shows recent vs. earlier receipt costs (lower is better).</p>
    </div>
  );
}
