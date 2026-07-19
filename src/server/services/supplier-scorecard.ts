import { prisma } from "@/lib/prisma";

/**
 * Supplier performance scorecard.
 *
 * For each supplier we roll up its purchase-order + goods-receipt history into a
 * handful of procurement KPIs that help decide who should be the *preferred*
 * supplier for a product:
 *
 *  - onTimePct   : % of received POs whose first receipt landed on/before the
 *                  expected date (POs without an expected date are excluded).
 *  - fillRatePct : units actually received ÷ units ordered across all POs that
 *                  have started receiving (captures short deliveries).
 *  - avgLeadDays : average days from PO creation → first goods receipt.
 *  - priceTrend  : weighted-avg unit cost of the most recent receipts vs. the
 *                  earlier ones → "up" | "down" | "flat" (+ % change).
 *  - totalSpend  : sum of received GRN values (paisa).
 *  - poCount / receivedPoCount / openPoCount.
 */

export interface SupplierScore {
  supplierId: string;
  name: string;
  poCount: number;
  receivedPoCount: number;
  openPoCount: number;
  onTimePct: number | null;
  fillRatePct: number | null;
  avgLeadDays: number | null;
  totalSpend: number;
  priceTrend: "up" | "down" | "flat" | null;
  priceChangePct: number | null;
  rating: number; // 0-100 composite health score
}

function round(n: number, d = 0) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export async function getSupplierScorecards(): Promise<SupplierScore[]> {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: {
      purchaseOrders: {
        include: {
          items: true,
          receipts: { include: { items: true }, orderBy: { createdAt: "asc" } },
        },
      },
    },
  });

  return suppliers.map((s) => {
    const pos = s.purchaseOrders.filter((p) => p.status !== "CANCELLED");
    const poCount = pos.length;
    const receivedPos = pos.filter((p) => p.receipts.length > 0);
    const receivedPoCount = receivedPos.length;
    const openPoCount = pos.filter((p) => p.status === "ORDERED" || p.status === "PARTIAL").length;

    // ── On-time delivery ──
    let onTimeEligible = 0;
    let onTime = 0;
    const leadDays: number[] = [];
    for (const p of receivedPos) {
      const firstReceipt = p.receipts[0];
      if (firstReceipt) {
        const lead = (firstReceipt.createdAt.getTime() - p.createdAt.getTime()) / 86400000;
        if (lead >= 0) leadDays.push(lead);
        if (p.expectedAt) {
          onTimeEligible++;
          if (firstReceipt.createdAt.getTime() <= p.expectedAt.getTime()) onTime++;
        }
      }
    }
    const onTimePct = onTimeEligible ? round((onTime / onTimeEligible) * 100) : null;
    const avgLeadDays = leadDays.length ? round(leadDays.reduce((a, b) => a + b, 0) / leadDays.length, 1) : null;

    // ── Fill rate (units received ÷ units ordered) across started POs ──
    let ordered = 0;
    let received = 0;
    for (const p of receivedPos) {
      for (const it of p.items) {
        ordered += it.quantity;
        received += Math.min(it.received, it.quantity); // cap over-delivery at ordered for fill-rate
      }
    }
    const fillRatePct = ordered ? round((received / ordered) * 100) : null;

    // ── Total spend (sum of received GRN values) ──
    let totalSpend = 0;
    // ── Price trend from chronological receipt unit costs ──
    const priceSeries: { t: number; cost: number; qty: number }[] = [];
    for (const p of pos) {
      for (const g of p.receipts) {
        totalSpend += Number(g.total);
        for (const gi of g.items) {
          priceSeries.push({ t: g.createdAt.getTime(), cost: Number(gi.unitCost), qty: gi.quantity });
        }
      }
    }
    priceSeries.sort((a, b) => a.t - b.t);

    let priceTrend: SupplierScore["priceTrend"] = null;
    let priceChangePct: number | null = null;
    if (priceSeries.length >= 2) {
      const mid = Math.floor(priceSeries.length / 2);
      const wavg = (arr: typeof priceSeries) => {
        const q = arr.reduce((s, x) => s + x.qty, 0) || 1;
        return arr.reduce((s, x) => s + x.cost * x.qty, 0) / q;
      };
      const early = wavg(priceSeries.slice(0, mid));
      const late = wavg(priceSeries.slice(mid));
      if (early > 0) {
        const change = ((late - early) / early) * 100;
        priceChangePct = round(change, 1);
        priceTrend = change > 2 ? "up" : change < -2 ? "down" : "flat";
      }
    }

    // ── Composite health rating (0-100) ──
    // 50% on-time, 35% fill-rate, 15% price stability (cheaper/steady = better).
    const otScore = onTimePct ?? 60;
    const frScore = fillRatePct ?? 60;
    const priceScore = priceChangePct == null ? 70 : Math.max(0, Math.min(100, 70 - priceChangePct * 2));
    const rating = round(otScore * 0.5 + frScore * 0.35 + priceScore * 0.15);

    return {
      supplierId: s.id,
      name: s.name,
      poCount,
      receivedPoCount,
      openPoCount,
      onTimePct,
      fillRatePct,
      avgLeadDays,
      totalSpend,
      priceTrend,
      priceChangePct,
      rating,
    };
  });
}
