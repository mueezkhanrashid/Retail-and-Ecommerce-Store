import { prisma } from "@/lib/prisma";

/**
 * ============================================================
 *  ADVANCED ANALYTICS — forecasting, customer cohorts, product performance
 * ------------------------------------------------------------
 *  All money is stored in paisa; we return RUPEE integers for charts and paisa
 *  where an exact money value is shown via formatMoney on the client.
 * ============================================================
 */

// ---------- helpers ----------

function monthStart(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function addMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
function monthLabel(d: Date) { return d.toLocaleDateString("en-PK", { month: "short", year: "2-digit" }); }
function ymKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }

/**
 * Ordinary least-squares linear regression on (x=0..n-1, y).
 * Returns slope, intercept and a predictor. Used for the sales trend line so
 * the forecast is a real projection, not a guess.
 */
export function linreg(y: number[]) {
  const n = y.length;
  if (n === 0) return { slope: 0, intercept: 0, predict: (_x: number) => 0 };
  const xs = y.map((_, i) => i);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, x, i) => a + x * y[i], 0);
  const sumX2 = xs.reduce((a, x) => a + x * x, 0);
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept, predict: (x: number) => intercept + slope * x };
}

// ---------- 1) Sales forecast ----------

/**
 * Monthly revenue for the last `history` months + a linear-regression forecast
 * for the next `ahead` months. Also returns a simple moving-average line for
 * context and a confidence band derived from residual spread.
 */
/**
 * Compute a multiplicative seasonal index per calendar month (1..12).
 * For each month we take the ratio of its revenue to the trailing trend value,
 * then average those ratios across years and normalise so the 12 indices average
 * 1.0. Returns null when there isn't enough history (<13 months) to be reliable.
 */
export function seasonalIndices(actual: number[], startMonth: number, trend: (x: number) => number): number[] | null {
  if (actual.length < 13) return null;
  const ratios: number[][] = Array.from({ length: 12 }, () => []);
  for (let i = 0; i < actual.length; i++) {
    const t = trend(i);
    if (t <= 0) continue;
    const monthIdx = (startMonth + i) % 12;
    ratios[monthIdx].push(actual[i] / t);
  }
  const raw = ratios.map((arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 1));
  const mean = raw.reduce((a, b) => a + b, 0) / 12 || 1;
  const idx = raw.map((r) => r / mean);
  // If everything is ~flat, there's effectively no seasonality.
  const spread = Math.max(...idx) - Math.min(...idx);
  return spread < 0.08 ? null : idx;
}

export async function getSalesForecast(history = 24, ahead = 3) {
  const now = new Date();
  const first = addMonths(monthStart(now), -(history - 1));

  const [orders, pos] = await Promise.all([
    prisma.order.findMany({ where: { createdAt: { gte: first }, status: { not: "CANCELLED" } }, select: { total: true, createdAt: true } }),
    prisma.pOSSale.findMany({ where: { createdAt: { gte: first } }, select: { total: true, createdAt: true } }),
  ]);

  // Bucket revenue (rupees) per month.
  const byMonth = new Map<string, number>();
  for (let i = 0; i < history; i++) byMonth.set(ymKey(addMonths(first, i)), 0);
  const add = (rows: { total: bigint | number; createdAt: Date }[]) => {
    for (const r of rows) {
      const k = ymKey(new Date(r.createdAt));
      if (byMonth.has(k)) byMonth.set(k, byMonth.get(k)! + Math.round(Number(r.total) / 100));
    }
  };
  add(orders as any); add(pos as any);

  // Trim leading zero-months (no data before the store opened) so the trend
  // isn't dragged down by an artificially long flat start.
  let startTrim = 0;
  const rawActual = Array.from({ length: history }, (_, i) => byMonth.get(ymKey(addMonths(first, i))) ?? 0);
  while (startTrim < rawActual.length - 1 && rawActual[startTrim] === 0) startTrim++;
  const actual = rawActual.slice(startTrim);
  const seriesFirst = addMonths(first, startTrim);
  const n = actual.length;
  const reg = linreg(actual);

  // --- Seasonality (multiplicative decomposition) ---
  const startMonthIdx = seriesFirst.getMonth();
  const indices = seasonalIndices(actual, startMonthIdx, reg.predict);
  const seasonal = indices !== null;

  const seasonalForX = (x: number) => (indices ? indices[(startMonthIdx + x) % 12] : 1);

  // Residual std-dev (against the seasonal-adjusted fit) → ±band.
  const fit = (x: number) => Math.max(0, reg.predict(x) * seasonalForX(x));
  const resid = actual.map((v, i) => v - fit(i));
  const variance = resid.reduce((a, r) => a + r * r, 0) / Math.max(1, resid.length);
  const std = Math.sqrt(variance);

  // 3-month trailing moving average for the historical line.
  const ma = actual.map((_, i) => {
    const f0 = Math.max(0, i - 2);
    const slice = actual.slice(f0, i + 1);
    return Math.round(slice.reduce((a, b) => a + b, 0) / slice.length);
  });

  const points: { label: string; actual: number | null; forecast: number | null; lower: number | null; upper: number | null; movingAvg: number | null; seasonalPct?: number }[] = [];
  for (let i = 0; i < n; i++) {
    points.push({ label: monthLabel(addMonths(seriesFirst, i)), actual: actual[i], forecast: null, lower: null, upper: null, movingAvg: ma[i] });
  }
  if (points.length) points[points.length - 1].forecast = actual[actual.length - 1];
  for (let j = 1; j <= ahead; j++) {
    const x = n - 1 + j;
    const f = Math.max(0, Math.round(fit(x)));
    const sIdx = seasonalForX(x);
    points.push({
      label: monthLabel(addMonths(seriesFirst, x)),
      actual: null,
      forecast: f,
      lower: Math.max(0, Math.round(f - 1.5 * std)),
      upper: Math.round(f + 1.5 * std),
      movingAvg: null,
      seasonalPct: seasonal ? Math.round((sIdx - 1) * 100) : 0,
    });
  }

  const nextMonth = points[n]?.forecast ?? 0;
  const lastActual = actual[actual.length - 1] || 0;
  const momGrowth = lastActual > 0 ? Math.round(((nextMonth - lastActual) / lastActual) * 100) : 0;
  const projectedTotal = points.slice(n).reduce((s, p) => s + (p.forecast ?? 0), 0);

  // Peak seasonal month name (for an insight chip).
  let peakMonth: string | null = null;
  if (indices) {
    const peakIdx = indices.indexOf(Math.max(...indices));
    peakMonth = new Date(2000, peakIdx, 1).toLocaleDateString("en-PK", { month: "long" });
  }

  return {
    points,
    trend: reg.slope >= 0 ? "up" : "down",
    monthlyGrowthPct: momGrowth,
    projectedNextMonth: nextMonth,
    projectedAheadTotal: projectedTotal,
    aheadMonths: ahead,
    seasonal,
    peakMonth,
    method: seasonal ? "Linear trend × seasonal index" : "Linear regression (OLS)",
  };
}

/**
 * ============================================================
 *  INVENTORY DEMAND FORECASTING — reorder suggestions from sales velocity
 * ------------------------------------------------------------
 *  For each active product we measure recent sales velocity (units/day over the
 *  last `windowDays`), project demand over the lead time + a safety buffer, and
 *  suggest a reorder quantity when the projection would breach the reorder level
 *  before replenishment. Days-of-cover tells staff how long current stock lasts.
 * ============================================================
 */
export async function getInventoryForecast(opts?: { windowDays?: number; leadDays?: number; coverDays?: number }) {
  const windowDays = opts?.windowDays ?? 30;
  const leadDays = opts?.leadDays ?? 7;   // supplier lead time
  const coverDays = opts?.coverDays ?? 21; // target days of stock to hold after reorder
  const since = new Date(); since.setDate(since.getDate() - windowDays);

  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true, name: true, reorderLevel: true, sellingPrice: true, costPrice: true,
      category: { select: { name: true } },
      preferredSupplier: { select: { id: true, name: true } },
      stock: { select: { quantity: true } },
      orderItems: { where: { order: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }, select: { quantity: true } },
      posItems: { where: { sale: { createdAt: { gte: since } } }, select: { quantity: true } },
    },
  });

  const rows = products.map((p) => {
    const sold = p.orderItems.reduce((s, i) => s + i.quantity, 0) + p.posItems.reduce((s, i) => s + i.quantity, 0);
    const stock = p.stock.reduce((s, x) => s + x.quantity, 0);
    const velocity = sold / windowDays; // units/day
    const daysOfCover = velocity > 0 ? Math.round(stock / velocity) : (stock > 0 ? Infinity : 0);
    const demandDuringLead = Math.ceil(velocity * leadDays);
    const targetStock = Math.ceil(velocity * (leadDays + coverDays));
    // Suggest reorder if we'd dip below the reorder level within the lead time.
    const projectedAtLead = stock - demandDuringLead;
    const needsReorder = velocity > 0 && projectedAtLead <= p.reorderLevel;
    const suggestedQty = needsReorder ? Math.max(0, targetStock - stock) : 0;
    // Urgency: how soon stock runs out relative to lead time.
    let urgency: "critical" | "soon" | "ok" = "ok";
    if (velocity > 0) {
      const daysLeft = stock / velocity;
      if (daysLeft <= leadDays) urgency = "critical";
      else if (daysLeft <= leadDays + 7) urgency = "soon";
    }
    return {
      id: p.id, name: p.name, category: p.category?.name ?? "Uncategorised",
      stock, reorderLevel: p.reorderLevel,
      sold30: sold,
      velocity: Math.round(velocity * 100) / 100,
      daysOfCover: daysOfCover === Infinity ? null : daysOfCover,
      suggestedQty, needsReorder, urgency,
      unitCost: Number(p.costPrice),
      reorderCost: suggestedQty * Number(p.costPrice),
      supplierId: p.preferredSupplier?.id ?? null,
      supplierName: p.preferredSupplier?.name ?? null,
    };
  });

  const suggestions = rows.filter((r) => r.needsReorder).sort((a, b) => {
    const rank = { critical: 0, soon: 1, ok: 2 } as const;
    if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
    return b.velocity - a.velocity;
  });

  const fastMovers = [...rows].filter((r) => r.velocity > 0).sort((a, b) => b.velocity - a.velocity).slice(0, 8);
  const totalReorderCost = suggestions.reduce((s, r) => s + r.reorderCost, 0);

  return {
    windowDays, leadDays, coverDays,
    suggestions,
    fastMovers,
    counts: {
      needsReorder: suggestions.length,
      critical: suggestions.filter((s) => s.urgency === "critical").length,
    },
    totalReorderCost,
  };
}

/**
 * ============================================================
 *  RFM CUSTOMER SEGMENTATION
 * ------------------------------------------------------------
 *  Score every customer on Recency (days since last order), Frequency (order
 *  count) and Monetary (total spend), each 1–5 by quintile, then map the
 *  combined RFM score to a human segment (Champions, Loyal, At Risk, …).
 * ============================================================
 */
export async function getRfmSegments() {
  const customers = await prisma.customer.findMany({
    select: {
      id: true, name: true, email: true, totalSpent: true, createdAt: true,
      orders: { where: { status: { not: "CANCELLED" } }, select: { createdAt: true, total: true } },
      posSales: { select: { createdAt: true, total: true } },
    },
  });

  const now = Date.now();
  const base = customers.map((c) => {
    const events = [...c.orders, ...c.posSales];
    const freq = events.length;
    const monetary = events.reduce((s, e) => s + Number(e.total), 0) || Number(c.totalSpent);
    const last = events.length ? Math.max(...events.map((e) => new Date(e.createdAt).getTime())) : new Date(c.createdAt).getTime();
    const recencyDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
    return { id: c.id, name: c.name, email: c.email, freq, monetary, recencyDays };
  }).filter((c) => c.freq > 0); // only customers who have purchased

  // Quintile scorer: returns a function value→1..5. Recency is inverted (recent = high).
  function quintiler(values: number[], invert = false) {
    const sorted = [...values].sort((a, b) => a - b);
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    const cuts = [q(0.2), q(0.4), q(0.6), q(0.8)];
    return (v: number) => {
      let s = 1;
      if (v > cuts[0]) s = 2;
      if (v > cuts[1]) s = 3;
      if (v > cuts[2]) s = 4;
      if (v > cuts[3]) s = 5;
      return invert ? 6 - s : s;
    };
  }

  const rScore = quintiler(base.map((c) => c.recencyDays), true);
  const fScore = quintiler(base.map((c) => c.freq));
  const mScore = quintiler(base.map((c) => c.monetary));

  function segmentOf(r: number, f: number, m: number): string {
    const fm = (f + m) / 2;
    if (r >= 4 && fm >= 4) return "Champions";
    if (r >= 3 && fm >= 3) return "Loyal";
    if (r >= 4 && fm <= 2) return "New / Promising";
    if (r <= 2 && fm >= 4) return "At Risk";
    if (r <= 2 && fm <= 2) return "Hibernating";
    if (r <= 1) return "Lost";
    return "Needs Attention";
  }

  const scored = base.map((c) => {
    const r = rScore(c.recencyDays), f = fScore(c.freq), m = mScore(c.monetary);
    return { ...c, r, f, m, rfm: `${r}${f}${m}`, segment: segmentOf(r, f, m) };
  });

  // Aggregate by segment.
  const segMap = new Map<string, { segment: string; count: number; revenue: number }>();
  for (const c of scored) {
    const cur = segMap.get(c.segment) ?? { segment: c.segment, count: 0, revenue: 0 };
    cur.count += 1; cur.revenue += c.monetary;
    segMap.set(c.segment, cur);
  }
  const totalRev = scored.reduce((s, c) => s + c.monetary, 0) || 1;
  const segments = [...segMap.values()]
    .map((s) => ({ ...s, revenueShare: Math.round((s.revenue / totalRev) * 1000) / 10, avgValue: Math.round(s.revenue / s.count) }))
    .sort((a, b) => b.revenue - a.revenue);

  // Top customers per key segment for actionability.
  const topByValue = [...scored].sort((a, b) => b.monetary - a.monetary).slice(0, 12)
    .map((c) => ({ id: c.id, name: c.name, email: c.email, segment: c.segment, spent: c.monetary, orders: c.freq, recencyDays: c.recencyDays, rfm: c.rfm }));

  return { segments, topCustomers: topByValue, totalCustomers: scored.length };
}

// ---------- 2) Customer cohorts (retention) ----------

/**
 * Cohort retention grid: group customers by the month of their FIRST order,
 * then measure how many placed another order in each subsequent month.
 * Returns rows with retention percentages (month 0 = 100%).
 */
export async function getCustomerCohorts(months = 6) {
  const now = new Date();
  const start = addMonths(monthStart(now), -(months - 1));

  // Every order with a customer, from the cohort window's earliest possible
  // first-order month. We look back a bit further to catch first orders.
  const orders = await prisma.order.findMany({
    where: { customerId: { not: null }, status: { not: "CANCELLED" } },
    select: { customerId: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  // First-order month per customer + set of active months per customer.
  const firstMonth = new Map<string, Date>();
  const activeMonths = new Map<string, Set<string>>();
  for (const o of orders) {
    const cid = o.customerId!;
    const m = monthStart(new Date(o.createdAt));
    if (!firstMonth.has(cid)) firstMonth.set(cid, m);
    if (!activeMonths.has(cid)) activeMonths.set(cid, new Set());
    activeMonths.get(cid)!.add(ymKey(m));
  }

  const cohortRows: { cohort: string; size: number; retention: (number | null)[] }[] = [];
  for (let c = 0; c < months; c++) {
    const cohortDate = addMonths(start, c);
    const cohortKey = ymKey(cohortDate);
    const members = [...firstMonth.entries()].filter(([, m]) => ymKey(m) === cohortKey).map(([cid]) => cid);
    const size = members.length;
    // For each offset month up to the present, % of the cohort active that month.
    const maxOffset = months - c;
    const retention: (number | null)[] = [];
    for (let off = 0; off < months; off++) {
      if (off >= maxOffset) { retention.push(null); continue; }
      const targetKey = ymKey(addMonths(cohortDate, off));
      const activeCount = members.filter((cid) => activeMonths.get(cid)?.has(targetKey)).length;
      retention.push(size > 0 ? Math.round((activeCount / size) * 100) : 0);
    }
    cohortRows.push({ cohort: monthLabel(cohortDate), size, retention });
  }

  // New vs returning customers per month (a companion chart).
  const newVsReturning: { label: string; newC: number; returning: number }[] = [];
  for (let c = 0; c < months; c++) {
    const md = addMonths(start, c);
    const key = ymKey(md);
    let newC = 0, returning = 0;
    // customers active this month
    const activeThis = new Set<string>();
    for (const [cid, set] of activeMonths) if (set.has(key)) activeThis.add(cid);
    for (const cid of activeThis) {
      if (ymKey(firstMonth.get(cid)!) === key) newC++; else returning++;
    }
    newVsReturning.push({ label: monthLabel(md), newC, returning });
  }

  return { cohorts: cohortRows, newVsReturning, months };
}

// ---------- 3) Product performance ----------

/**
 * Rich product performance: revenue, estimated gross margin, revenue share and
 * category breakdown. Uses OrderItem for real sold revenue where available,
 * falling back to soldCount × price.
 */
export async function getProductPerformance(limit = 12) {
  const products = await prisma.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: {
      id: true, name: true, soldCount: true, sellingPrice: true, costPrice: true,
      reorderLevel: true,
      category: { select: { name: true } },
      stock: { select: { quantity: true } },
      orderItems: { select: { quantity: true, total: true } },
    },
  });

  const rows = products.map((p) => {
    const soldFromOrders = p.orderItems.reduce((s, i) => s + i.quantity, 0);
    const revenueFromOrders = p.orderItems.reduce((s, i) => s + Number(i.total), 0);
    const units = soldFromOrders || p.soldCount;
    const revenue = revenueFromOrders || units * Number(p.sellingPrice);
    const cost = units * Number(p.costPrice);
    const margin = revenue - cost;
    const marginPct = revenue > 0 ? Math.round((margin / revenue) * 100) : 0;
    const stock = p.stock.reduce((s, x) => s + x.quantity, 0);
    return {
      id: p.id, name: p.name, category: p.category?.name ?? "Uncategorised",
      units, revenue, margin, marginPct, stock, reorderLevel: p.reorderLevel,
    };
  });

  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0) || 1;
  const withShare = rows.map((r) => ({ ...r, sharePct: Math.round((r.revenue / totalRevenue) * 1000) / 10 }));

  const topByRevenue = [...withShare].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
  const topByMargin = [...withShare].filter((r) => r.units > 0).sort((a, b) => b.margin - a.margin).slice(0, limit);
  // Dead stock: has inventory but sold ≤2 units.
  const deadStock = [...withShare].filter((r) => r.stock > 0 && r.units <= 2)
    .map((r) => ({ ...r, tiedCapital: r.stock * (r.revenue && r.units ? Math.round(r.revenue / r.units) : 0) }))
    .sort((a, b) => b.stock - a.stock).slice(0, limit);

  // Category revenue breakdown.
  const catMap = new Map<string, number>();
  for (const r of withShare) catMap.set(r.category, (catMap.get(r.category) ?? 0) + r.revenue);
  const byCategory = [...catMap.entries()].map(([name, revenue]) => ({ name, value: Math.round(revenue / 100) }))
    .sort((a, b) => b.value - a.value);

  return {
    topByRevenue: topByRevenue.map((r) => ({ ...r, revenue: Math.round(r.revenue / 100), margin: Math.round(r.margin / 100) })),
    topByMargin: topByMargin.map((r) => ({ ...r, revenue: Math.round(r.revenue / 100), margin: Math.round(r.margin / 100) })),
    deadStock: deadStock.map((r) => ({ ...r, revenue: Math.round(r.revenue / 100) })),
    byCategory,
  };
}
