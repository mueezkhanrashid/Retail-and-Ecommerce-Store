"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useSWRConfig } from "swr";
import { toast } from "sonner";
import { Bell, CreditCard, AlertTriangle, ShoppingBag } from "lucide-react";

/**
 * Subscribes to the SSE /api/events stream for staff users and surfaces
 * live toasts + revalidates relevant SWR keys (true push, not just polling).
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { status, data } = useSession();
  const { mutate } = useSWRConfig();
  const role = (data?.user as any)?.role;

  React.useEffect(() => {
    if (status !== "authenticated" || role === "CUSTOMER") return;

    const es = new EventSource("/api/events");

    es.addEventListener("notify", (e: MessageEvent) => {
      let ev: any;
      try { ev = JSON.parse(e.data); } catch { return; }

      const icon =
        ev.type === "PAYMENT" ? "💳" :
        ev.type === "LOW_STOCK" ? "⚠️" :
        ev.type === "ORDER" || ev.type === "SALE" ? "🛍️" : "🔔";
      toast(`${icon} ${ev.title}`, { description: ev.body });

      // Revalidate live data so dashboards/lists update instantly.
      mutate("/api/notifications");
      if (ev.type === "ORDER" || ev.type === "SALE" || ev.type === "PAYMENT") {
        mutate("/api/dashboard");
        mutate("/api/orders");
        mutate((key) => typeof key === "string" && key.startsWith("/api/dashboard"), undefined, { revalidate: true });
      }
      if (ev.type === "LOW_STOCK") mutate("/api/inventory");
    });

    es.onerror = () => { /* browser auto-reconnects */ };
    return () => es.close();
  }, [status, role, mutate]);

  return <>{children}</>;
}
