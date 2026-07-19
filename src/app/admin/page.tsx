"use client";

import * as React from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  TrendingUp, DollarSign, Wallet, ShoppingBag, Package, Users,
  AlertTriangle, Receipt, BarChart3, Trophy, Building2,
  ShoppingCart, PlusCircle, ClipboardList, FileBarChart, ArrowRight,
} from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { StatCard } from "@/components/admin/stat-card";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassSelect } from "@/components/glass/glass-input";
import { SalesAreaChart, CategoryPieChart } from "@/components/charts/charts-lazy";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";

const statusVariant: Record<string, any> = {
  DELIVERED: "success", SHIPPED: "secondary", PROCESSING: "warning",
  PENDING: "muted", CONFIRMED: "default", CANCELLED: "destructive",
};

export default function DashboardPage() {
  const [branchId, setBranchId] = React.useState("");
  const { data: statsRes, isLoading } = useSWR(`/api/dashboard${branchId ? `?branchId=${branchId}` : ""}`);
  const { data: chartRes } = useSWR(`/api/dashboard/charts${branchId ? `?branchId=${branchId}` : ""}`);
  const { data: branchRes } = useSWR("/api/branches");
  const s = statsRes?.data;
  const charts = chartRes?.data;
  const branches = branchRes?.data ?? [];

  return (
    <div className="animate-fade-in">
      <PageHeader title="Dashboard" description="Real-time overview of your business performance"
        action={branches.length > 1 && (
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-muted-foreground" />
            <GlassSelect value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-10 w-48">
              <option value="">All Branches</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </GlassSelect>
          </div>
        )}
      />

      {/* Quick actions */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { href: "/admin/pos", label: "New Sale", desc: "Open POS", icon: ShoppingCart, accent: "from-primary/20 to-primary/5 text-primary" },
          { href: "/admin/products", label: "Add Product", desc: "New item", icon: PlusCircle, accent: "from-secondary/20 to-secondary/5 text-secondary" },
          { href: "/admin/orders", label: "Orders", desc: "Manage", icon: ClipboardList, accent: "from-success/20 to-success/5 text-success" },
          { href: "/admin/reports", label: "Reports", desc: "Insights", icon: FileBarChart, accent: "from-warning/20 to-warning/5 text-warning" },
        ].map((a) => (
          <Link key={a.href} href={a.href}>
            <GlassCard className="tile-hover group flex items-center gap-3 p-4">
              <span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ring-1 ring-white/10 ${a.accent}`}>
                <a.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{a.label}</p>
                <p className="text-xs text-muted-foreground">{a.desc}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </GlassCard>
          </Link>
        ))}
      </div>

      {/* Primary stats */}
      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading || !s ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
        ) : (
          <>
            <StatCard label="Today's Sales" value={formatMoney(s.todaySales)} icon={<TrendingUp />} accent="primary" hint={`${s.todayOrders} orders`} />
            <StatCard label="Monthly Revenue" value={formatMoney(s.revenue)} icon={<DollarSign />} accent="secondary" />
            <StatCard label="Expenses (mo)" value={formatMoney(s.expenses)} icon={<Wallet />} accent="warning" />
            <StatCard label="Profit (mo)" value={formatMoney(s.profit)} icon={<BarChart3 />} accent={s.profit >= 0 ? "success" : "destructive"} />
          </>
        )}
      </div>

      {/* Secondary stats */}
      <div className="stagger mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading || !s ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
        ) : (
          <>
            <StatCard label="Total Orders" value={String(s.orders)} icon={<ShoppingBag />} accent="primary" />
            <StatCard label="Products" value={String(s.products)} icon={<Package />} accent="secondary" />
            <StatCard label="Customers" value={String(s.customers)} icon={<Users />} accent="success" />
            <StatCard label="Weekly Sales" value={formatMoney(s.weekSales)} icon={<Receipt />} accent="warning" />
          </>
        )}
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <GlassCardHeader>
            <GlassCardTitle>Sales — Last 14 Days</GlassCardTitle>
          </GlassCardHeader>
          <GlassCardContent>
            {charts ? <SalesAreaChart data={charts.sales} /> : <Skeleton className="h-[280px]" />}
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader>
            <GlassCardTitle>Stock by Category</GlassCardTitle>
          </GlassCardHeader>
          <GlassCardContent>
            {charts ? <CategoryPieChart data={charts.categories} /> : <Skeleton className="h-[280px]" />}
          </GlassCardContent>
        </GlassCard>
      </div>

      {/* Lists */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <GlassCardHeader className="flex-row items-center justify-between">
            <GlassCardTitle>Recent Orders</GlassCardTitle>
            <Link href="/admin/orders" className="text-sm text-primary hover:underline">View all</Link>
          </GlassCardHeader>
          <GlassCardContent>
            {!s ? (
              <Skeleton className="h-48" />
            ) : s.recentOrders.length === 0 ? (
              <EmptyState icon={<ShoppingBag />} title="No orders yet" />
            ) : (
              <div className="divide-y divide-white/5">
                {s.recentOrders.map((o: any) => (
                  <div key={o.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium">{o.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">{o.customer} · {formatDate(o.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">{formatMoney(o.total)}</span>
                      <Badge variant={statusVariant[o.status] ?? "muted"}>{o.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCardContent>
        </GlassCard>

        <div className="space-y-4">
          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2">
              <AlertTriangle className="size-4 text-warning" />
              <GlassCardTitle className="text-base">Low Stock Alerts</GlassCardTitle>
            </GlassCardHeader>
            <GlassCardContent>
              {!s ? <Skeleton className="h-32" /> : s.lowStock.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">All stock healthy ✅</p>
              ) : (
                <div className="space-y-2">
                  {s.lowStock.map((l: any) => (
                    <div key={l.sku} className="flex items-center justify-between text-sm">
                      <span className="truncate pr-2">{l.product}</span>
                      <Badge variant={l.quantity === 0 ? "destructive" : "warning"}>{l.quantity} left</Badge>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>

          <GlassCard>
            <GlassCardHeader className="flex-row items-center gap-2">
              <Trophy className="size-4 text-primary" />
              <GlassCardTitle className="text-base">Top Sellers</GlassCardTitle>
            </GlassCardHeader>
            <GlassCardContent>
              {!s ? <Skeleton className="h-32" /> : (
                <div className="space-y-3">
                  {s.topProducts.map((p: any, i: number) => (
                    <div key={p.id} className="flex items-center gap-3 text-sm">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="text-muted-foreground">{p.soldCount} sold</span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>

          <ActivityFeed />
        </div>
      </div>
    </div>
  );
}
