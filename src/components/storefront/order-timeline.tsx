"use client";

import * as React from "react";
import { CheckCircle2, Clock, Package, Truck, Home, XCircle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ordered fulfilment steps a normal order passes through. */
const STEPS = [
  { key: "PENDING", label: "Placed", icon: Clock },
  { key: "CONFIRMED", label: "Confirmed", icon: CheckCircle2 },
  { key: "PROCESSING", label: "Processing", icon: Package },
  { key: "SHIPPED", label: "Shipped", icon: Truck },
  { key: "DELIVERED", label: "Delivered", icon: Home },
] as const;

/**
 * Compact horizontal order-status timeline for the customer account page.
 * Highlights completed + current steps; shows a distinct banner for
 * CANCELLED / RETURNED orders (which leave the normal happy path).
 */
export function OrderTimeline({ status, paymentStatus }: { status: string; paymentStatus?: string }) {
  const s = (status || "PENDING").toUpperCase();
  const ps = (paymentStatus || "").toUpperCase();

  // Manual payment (Easypaisa/JazzCash/Bank) uploaded → waiting for the admin to
  // verify the screenshot before the order enters the normal flow.
  if (ps === "AWAITING_CONFIRMATION" && (s === "PENDING")) {
    return (
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-xs font-medium text-warning">
        <Clock className="mt-0.5 size-4 shrink-0" />
        <span>Payment received — <strong>awaiting confirmation</strong>. We're verifying your payment screenshot; your order will be confirmed shortly.</span>
      </div>
    );
  }

  if (s === "CANCELLED") {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
        <XCircle className="size-4 shrink-0" /> This order was cancelled.
      </div>
    );
  }
  if (s === "RETURNED") {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-xs font-medium text-warning">
        <RotateCcw className="size-4 shrink-0" /> This order was returned.
      </div>
    );
  }

  const currentIndex = Math.max(0, STEPS.findIndex((x) => x.key === s));

  return (
    <div className="mt-4" role="group" aria-label={`Order status: ${STEPS[currentIndex]?.label}`}>
      <div className="relative flex items-start justify-between">
        {/* connecting track */}
        <div className="absolute left-0 right-0 top-[14px] h-0.5 bg-white/10" aria-hidden />
        <div
          className="absolute left-0 top-[14px] h-0.5 bg-gradient-to-r from-primary to-secondary transition-all duration-500"
          style={{ width: `${(currentIndex / (STEPS.length - 1)) * 100}%` }}
          aria-hidden
        />
        {STEPS.map((step, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          const Icon = step.icon;
          return (
            <div key={step.key} className="relative z-10 flex flex-1 flex-col items-center gap-1.5">
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-full border-2 transition-all duration-300",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary bg-primary text-primary-foreground shadow-glow-sm ring-4 ring-primary/20",
                  !done && !active && "border-white/20 bg-background text-muted-foreground"
                )}
                aria-current={active ? "step" : undefined}
              >
                <Icon className="size-3.5" />
              </span>
              <span className={cn("text-center text-[10px] leading-tight sm:text-[11px]", i <= currentIndex ? "font-medium text-foreground" : "text-muted-foreground")}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
