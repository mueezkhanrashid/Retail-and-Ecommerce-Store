import { prisma } from "@/lib/prisma";

/**
 * ============================================================
 *  PROFIT & LOSS STATEMENT — real, itemised, period-scoped
 * ------------------------------------------------------------
 *  Unlike the rough "revenue × 0.6" estimate, this computes COGS from the ACTUAL
 *  cost price of every sold unit (online OrderItems + POS items), derives gross
 *  profit, then subtracts operating expenses (broken down by category) to get
 *  net profit. All money is paisa in, paisa out (formatMoney on the client).
 * ============================================================
 */

export type PnlPeriod = "this_month" | "last_month" | "this_year" | "last_30" | "all";

function periodRange(period: PnlPeriod): { from: Date | null; to: Date | null; label: string } {
  const now = new Date();
  if (period === "this_month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from, to: null, label: from.toLocaleDateString("en-PK", { month: "long", year: "numeric" }) };
  }
  if (period === "last_month") {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from, to, label: from.toLocaleDateString("en-PK", { month: "long", year: "numeric" }) };
  }
  if (period === "this_year") {
    const from = new Date(now.getFullYear(), 0, 1);
    return { from, to: null, label: String(now.getFullYear()) };
  }
  if (period === "last_30") {
    const from = new Date(now); from.setDate(from.getDate() - 30);
    return { from, to: null, label: "Last 30 days" };
  }
  return { from: null, to: null, label: "All time" };
}

function dateFilter(from: Date | null, to: Date | null) {
  if (!from && !to) return {};
  const createdAt: any = {};
  if (from) createdAt.gte = from;
  if (to) createdAt.lt = to;
  return { createdAt };
}

export async function getProfitAndLoss(period: PnlPeriod = "this_month") {
  const { from, to, label } = periodRange(period);
  const df = dateFilter(from, to);

  // Pull sold line items (with product cost) for real COGS + gross revenue.
  const [orders, posSales, expenseGroups, prevRange] = await Promise.all([
    prisma.order.findMany({
      where: { status: { not: "CANCELLED" }, ...df },
      select: { subtotal: true, discount: true, tax: true, shipping: true, total: true, items: { select: { quantity: true, total: true, product: { select: { costPrice: true } } } } },
    }),
    prisma.pOSSale.findMany({
      where: { ...df },
      select: { subtotal: true, discount: true, tax: true, total: true, items: { select: { quantity: true, total: true, product: { select: { costPrice: true } } } } },
    }),
    prisma.expense.groupBy({ by: ["category"], _sum: { amount: true }, where: { ...df } }),
    // Previous comparable period for deltas.
    (async () => {
      if (!from) return null;
      const span = (to ?? new Date()).getTime() - from.getTime();
      const prevTo = from;
      const prevFrom = new Date(from.getTime() - span);
      return { from: prevFrom, to: prevTo };
    })(),
  ]);

  const num = (v: bigint | number) => Number(v);
  let grossSales = 0, discounts = 0, tax = 0, shipping = 0, cogs = 0, unitsSold = 0;

  const accrue = (rows: any[]) => {
    for (const r of rows) {
      grossSales += num(r.subtotal ?? 0);
      discounts += num(r.discount ?? 0);
      tax += num(r.tax ?? 0);
      shipping += num(r.shipping ?? 0);
      for (const it of r.items ?? []) {
        unitsSold += it.quantity;
        cogs += it.quantity * num(it.product?.costPrice ?? 0);
      }
    }
  };
  accrue(orders); accrue(posSales);

  const netSales = grossSales - discounts; // revenue net of discounts (ex-tax)
  const grossProfit = netSales - cogs;
  const grossMarginPct = netSales > 0 ? Math.round((grossProfit / netSales) * 1000) / 10 : 0;

  const expenseByCategory = expenseGroups
    .map((e) => ({ category: e.category, amount: num(e._sum.amount ?? 0) }))
    .sort((a, b) => b.amount - a.amount);
  const operatingExpenses = expenseByCategory.reduce((s, e) => s + e.amount, 0);

  const operatingProfit = grossProfit - operatingExpenses;
  const netProfit = operatingProfit; // (no separate interest/tax lines in this model)
  const netMarginPct = netSales > 0 ? Math.round((netProfit / netSales) * 1000) / 10 : 0;

  // Previous-period net profit for a delta chip.
  let prevNetProfit: number | null = null;
  if (prevRange) {
    const pdf = dateFilter(prevRange.from, prevRange.to);
    const [po, pp, pe] = await Promise.all([
      prisma.order.findMany({ where: { status: { not: "CANCELLED" }, ...pdf }, select: { subtotal: true, discount: true, items: { select: { quantity: true, product: { select: { costPrice: true } } } } } }),
      prisma.pOSSale.findMany({ where: { ...pdf }, select: { subtotal: true, discount: true, items: { select: { quantity: true, product: { select: { costPrice: true } } } } } }),
      prisma.expense.aggregate({ _sum: { amount: true }, where: { ...pdf } }),
    ]);
    let pNet = 0, pGross = 0, pDisc = 0, pCogs = 0;
    for (const r of [...po, ...pp]) {
      pGross += num(r.subtotal ?? 0); pDisc += num((r as any).discount ?? 0);
      for (const it of r.items ?? []) pCogs += it.quantity * num(it.product?.costPrice ?? 0);
    }
    pNet = (pGross - pDisc) - pCogs - num(pe._sum.amount ?? 0);
    prevNetProfit = pNet;
  }

  const netProfitDeltaPct = prevNetProfit && prevNetProfit !== 0
    ? Math.round(((netProfit - prevNetProfit) / Math.abs(prevNetProfit)) * 100)
    : null;

  return {
    period, label,
    lines: {
      grossSales, discounts, netSales, cogs, grossProfit, grossMarginPct,
      operatingExpenses, expenseByCategory,
      operatingProfit, taxCollected: tax, shippingCollected: shipping,
      netProfit, netMarginPct,
    },
    unitsSold,
    prevNetProfit,
    netProfitDeltaPct,
  };
}
