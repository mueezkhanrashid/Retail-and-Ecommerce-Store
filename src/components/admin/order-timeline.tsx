"use client";

import * as React from "react";
import { Clock, CheckCircle2, Package, Truck, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

// Ordered fulfillment lifecycle used to render the visual timeline.
const FLOW = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;
const FLOW_META: Record<string, { label: string; icon: any }> = {
  PENDING: { label: "Placed", icon: Clock },
  CONFIRMED: { label: "Confirmed", icon: CheckCircle2 },
  PROCESSING: { label: "Processing", icon: Package },
  SHIPPED: { label: "Shipped", icon: Truck },
  DELIVERED: { label: "Delivered", icon: CheckCircle2 },
};

/**
 * Visual order-status stepper. `size="lg"` renders a larger, roomier version
 * for the dedicated detail page; the default fits inside the list drawer.
 */
export function OrderTimeline({ status, size = "md" }: { status: string; size?: "md" | "lg" }) {
  if (status === "CANCELLED" || status === "RETURNED") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-3 py-2.5 text-sm font-medium text-destructive">
        <XCircle className="size-4" /> Order {status.toLowerCase()}
      </div>
    );
  }
  const activeIdx = FLOW.indexOf(status as any);
  const dot = size === "lg" ? "size-10 [&_svg]:size-[1.15rem]" : "size-8 [&_svg]:size-4";
  const label = size === "lg" ? "text-xs" : "text-[10px]";
  return (
    <div className="flex items-center">
      {FLOW.map((s, i) => {
        const meta = FLOW_META[s];
        const done = i <= activeIdx;
        const current = i === activeIdx;
        const Icon = meta.icon;
        return (
          <React.Fragment key={s}>
            <div className="flex flex-col items-center gap-1.5">
              <div className={cn(
                "grid place-items-center rounded-full ring-1 transition-all", dot,
                done ? "bg-primary text-white ring-primary" : "bg-[hsl(var(--muted))] text-muted-foreground ring-[hsl(var(--border))]",
                current && "scale-110 shadow-[0_0_0_5px_hsl(var(--primary)/0.15)]",
              )}>
                <Icon />
              </div>
              <span className={cn("font-medium", label, done ? "text-foreground" : "text-muted-foreground")}>{meta.label}</span>
            </div>
            {i < FLOW.length - 1 && (
              <div className={cn("mx-1.5 h-0.5 flex-1 rounded-full transition-colors", i < activeIdx ? "bg-primary" : "bg-[hsl(var(--border))]")} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
