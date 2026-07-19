"use client";
import useSWR, { mutate } from "swr";
import { Bell, AlertTriangle, ShoppingBag, CreditCard, Info, Check } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

const icons: Record<string, any> = { LOW_STOCK: AlertTriangle, ORDER: ShoppingBag, PAYMENT: CreditCard, SYSTEM: Info };
const colors: Record<string, string> = { LOW_STOCK: "text-warning", ORDER: "text-primary", PAYMENT: "text-success", SYSTEM: "text-secondary" };

export default function NotificationsPage() {
  const { data, isLoading } = useSWR("/api/notifications");
  const items = data?.data?.notifications ?? [];
  async function markAll() { await apiPost("/api/notifications/read", {}); mutate("/api/notifications"); }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Bell />} title="Notifications" description="Low stock, orders, payments & system alerts" action={<GlassButton variant="secondary" onClick={markAll}><Check className="size-4" /> Mark all read</GlassButton>} />
      {isLoading ? <Skeleton className="h-64 rounded-2xl" /> : items.length === 0 ? (
        <GlassCard className="p-6"><EmptyState icon={<Bell />} title="No notifications" /></GlassCard>
      ) : (
        <GlassCard className="divide-y divide-white/5">
          {items.map((n: any) => {
            const Icon = icons[n.type] ?? Info;
            return (
              <div key={n.id} className={`flex items-start gap-3 p-4 ${!n.read ? "bg-primary/5" : ""}`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 ${colors[n.type] ?? "text-foreground"}`}><Icon className="size-4" /></span>
                <div className="flex-1">
                  <p className="text-sm font-medium">{n.title}</p>
                  {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(n.createdAt, { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                {!n.read && <span className="mt-1 size-2 rounded-full bg-primary" />}
              </div>
            );
          })}
        </GlassCard>
      )}
    </div>
  );
}
