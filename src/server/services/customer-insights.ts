import { prisma } from "@/lib/prisma";

/**
 * ============================================================
 *  CUSTOMER "WRAPPED" / INSIGHTS — a personal shopping year-in-review
 * ------------------------------------------------------------
 *  Computes fun, shareable stats for a single logged-in customer from their
 *  own orders: total spent, orders, items, favourite category, top product,
 *  money saved via discounts, loyalty points, busiest month, a percentile vs
 *  other shoppers, and a light-hearted "shopping personality".
 *  Read-only, scoped strictly to the caller's customerId.
 * ============================================================
 */

export async function getCustomerInsights(customerId: string, year?: number) {
  const now = new Date();
  const targetYear = year ?? now.getFullYear();
  const from = new Date(targetYear, 0, 1);
  const to = new Date(targetYear + 1, 0, 1);

  const [customer, orders] = await Promise.all([
    prisma.customer.findUnique({
      where: { id: customerId },
      select: { name: true, loyaltyPoints: true, membershipLevel: true, totalSpent: true, createdAt: true },
    }),
    prisma.order.findMany({
      where: { customerId, status: { not: "CANCELLED" }, createdAt: { gte: from, lt: to } },
      select: {
        total: true, subtotal: true, discount: true, createdAt: true,
        items: { select: { name: true, quantity: true, total: true, product: { select: { category: { select: { name: true } } } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!customer) return null;

  const num = (v: bigint | number) => Number(v);
  const orderCount = orders.length;
  const totalSpent = orders.reduce((s, o) => s + num(o.total), 0);
  const totalSaved = orders.reduce((s, o) => s + num(o.discount), 0);
  const itemsBought = orders.reduce((s, o) => s + o.items.reduce((a, i) => a + i.quantity, 0), 0);
  const avgOrder = orderCount > 0 ? Math.round(totalSpent / orderCount) : 0;

  // Favourite category (by units) + top product (by spend).
  const catUnits = new Map<string, number>();
  const productSpend = new Map<string, { name: string; spent: number; qty: number }>();
  for (const o of orders) {
    for (const it of o.items) {
      const cat = it.product?.category?.name ?? "Other";
      catUnits.set(cat, (catUnits.get(cat) ?? 0) + it.quantity);
      const cur = productSpend.get(it.name) ?? { name: it.name, spent: 0, qty: 0 };
      cur.spent += num(it.total); cur.qty += it.quantity;
      productSpend.set(it.name, cur);
    }
  }
  const favCategory = [...catUnits.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const topProduct = [...productSpend.values()].sort((a, b) => b.spent - a.spent)[0] ?? null;

  // Busiest month.
  const monthCount = new Array(12).fill(0);
  for (const o of orders) monthCount[new Date(o.createdAt).getMonth()]++;
  const busiestMonthIdx = monthCount.indexOf(Math.max(...monthCount));
  const busiestMonth = orderCount > 0 ? new Date(2000, busiestMonthIdx, 1).toLocaleDateString("en-PK", { month: "long" }) : null;

  // "Top N%" ranking vs other spending customers (by total spend, all-time).
  // topPercent = 1 means this customer is the very top spender.
  const allSpends = (await prisma.customer.findMany({ select: { totalSpent: true } }))
    .map((c) => num(c.totalSpent)).filter((v) => v > 0);
  const mySpendAll = num(customer.totalSpent);
  const rank = allSpends.filter((v) => v > mySpendAll).length + 1; // 1 = highest
  const topPercent = allSpends.length > 0 ? Math.max(1, Math.round((rank / allSpends.length) * 100)) : 100;
  const percentile = allSpends.length > 0 ? Math.round((allSpends.filter((v) => v <= mySpendAll).length / allSpends.length) * 100) : 0;

  // Light-hearted personality label.
  let personality = "Casual Browser";
  if (orderCount >= 12) personality = "Power Shopper";
  else if (orderCount >= 6) personality = "Loyal Regular";
  else if (avgOrder >= 5000000) personality = "Big Spender"; // Rs 50k+ avg order
  else if (totalSaved > 0 && totalSaved * 4 >= totalSpent) personality = "Deal Hunter";
  else if (orderCount >= 1) personality = "Selective Shopper";

  return {
    year: targetYear,
    name: customer.name,
    hasData: orderCount > 0,
    memberSince: customer.createdAt,
    membershipLevel: customer.membershipLevel,
    loyaltyPoints: customer.loyaltyPoints,
    stats: {
      orderCount, totalSpent, totalSaved, itemsBought, avgOrder,
      favCategory,
      topProduct: topProduct ? { name: topProduct.name, spent: topProduct.spent, qty: topProduct.qty } : null,
      busiestMonth,
      percentile,
      topPercent,
    },
    personality,
  };
}
