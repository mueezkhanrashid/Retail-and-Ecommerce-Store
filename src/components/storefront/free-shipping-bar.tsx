"use client";

import { Truck, PartyPopper } from "lucide-react";
import { useCurrency } from "@/components/currency-provider";
import { computeTotals } from "@/lib/shipping";

/**
 * Free-shipping progress bar. Nudges shoppers toward the threshold — a proven
 * way to reduce cart abandonment from "unexpected shipping cost" and lift AOV.
 */
export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const { money } = useCurrency();
  const t = computeTotals(subtotal);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
      <div className="mb-2 flex items-center gap-2 text-sm">
        {t.freeShipping ? (
          <>
            <PartyPopper className="size-4 text-success" />
            <span className="font-medium text-success">You've unlocked free delivery!</span>
          </>
        ) : (
          <>
            <Truck className="size-4 text-primary" />
            <span className="text-foreground/90">
              Add <span className="font-semibold text-primary">{money(t.remainingForFreeShipping)}</span> more for{" "}
              <span className="font-semibold">free delivery</span>
            </span>
          </>
        )}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all duration-500"
          style={{ width: `${t.freeShippingProgress}%` }}
        />
      </div>
    </div>
  );
}
