"use client";

import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  Activity, User, ShoppingBag, Package, CreditCard, Boxes, ShieldCheck, Bot, Trash2, Pencil, Plus, LogIn,
} from "lucide-react";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { Skeleton } from "@/components/ui/primitives";

// Map action prefixes to an icon + accent colour for a scannable feed.
function actionMeta(action: string): { icon: any; color: string } {
  const a = (action || "").toUpperCase();
  if (a.startsWith("LOGIN") || a.includes("PASSWORD") || a.includes("2FA")) return { icon: LogIn, color: "text-info" };
  if (a.startsWith("PRODUCT")) return { icon: a.includes("DELETE") ? Trash2 : a.includes("CREATE") ? Plus : Pencil, color: "text-secondary" };
  if (a.startsWith("ORDER")) return { icon: ShoppingBag, color: "text-primary" };
  if (a === "SALE" || a.includes("PAYMENT")) return { icon: CreditCard, color: "text-success" };
  if (a.includes("INVENTORY") || a.includes("STOCK") || a.includes("IMPORT")) return { icon: Boxes, color: "text-warning" };
  if (a.startsWith("CUSTOMER")) return { icon: User, color: "text-secondary" };
  if (a.startsWith("AGENT")) return { icon: Bot, color: "text-primary" };
  if (a.includes("SUPPLIER") || a.includes("PURCHASE")) return { icon: Package, color: "text-info" };
  return { icon: ShieldCheck, color: "text-muted-foreground" };
}

/** Turn an action code into a friendly verb, e.g. PRODUCT_UPDATE → "updated a product". */
function humanize(action: string): string {
  return (action || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b(\w)/g, (m) => m);
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24); return `${days}d ago`;
}

/**
 * Staff activity feed for the dashboard — a compact stream of recent team
 * actions (from the audit log). Silently hides if the viewer lacks audit.read.
 * Live-refreshes every 20s.
 */
export function ActivityFeed() {
  const { data, error, isLoading } = useSWR("/api/activity?limit=12", { refreshInterval: 20000 });
  // Hide entirely on permission error (non-privileged staff).
  if (error) return null;
  const items = data?.data?.items ?? [];
  const last24h = data?.data?.last24h ?? 0;

  return (
    <GlassCard>
      <GlassCardHeader className="flex-row items-center justify-between">
        <GlassCardTitle className="flex items-center gap-2 text-base"><Activity className="size-4 text-primary" /> Team Activity</GlassCardTitle>
        <div className="flex items-center gap-2">
          {last24h > 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">{last24h} today</span>}
          <Link href="/admin/audit" className="text-sm text-primary hover:underline">Audit log</Link>
        </div>
      </GlassCardHeader>
      <GlassCardContent>
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No recent activity.</p>
        ) : (
          <div className="relative space-y-0.5">
            {items.map((it: any) => {
              const meta = actionMeta(it.action);
              const Icon = meta.icon;
              return (
                <div key={it.id} className="flex items-start gap-3 rounded-lg px-1.5 py-2 transition hover:bg-white/[0.03]">
                  <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 ${meta.color}`}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      <span className="font-medium">{it.actor}</span>{" "}
                      <span className="text-muted-foreground">{humanize(it.action)}</span>
                      {it.detail && <span className="text-muted-foreground"> — {it.detail}</span>}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {it.role ? `${it.role} · ` : ""}{timeAgo(it.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCardContent>
    </GlassCard>
  );
}
