import { prisma } from "@/lib/prisma";

type Range = "daily" | "weekly" | "monthly" | "yearly";

function buckets(range: Range) {
  const now = new Date();
  const out: { label: string; from: Date; to: Date }[] = [];
  if (range === "daily") {
    for (let i = 13; i >= 0; i--) {
      const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - i);
      const to = new Date(from); to.setDate(to.getDate() + 1);
      out.push({ label: from.toLocaleDateString("en-PK", { month: "short", day: "numeric" }), from, to });
    }
  } else if (range === "weekly") {
    for (let i = 11; i >= 0; i--) {
      const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - i * 7 - 6);
      const to = new Date(from); to.setDate(to.getDate() + 7);
      out.push({ label: `W${12 - i}`, from, to });
    }
  } else if (range === "monthly") {
    for (let i = 11; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      out.push({ label: from.toLocaleDateString("en-PK", { month: "short" }), from, to });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      const from = new Date(now.getFullYear() - i, 0, 1);
      const to = new Date(now.getFullYear() - i + 1, 0, 1);
      out.push({ label: String(now.getFullYear() - i), from, to });
    }
  }
  return out;
}

export async function getAnalytics(range: Range = "monthly") {
  const bs = buckets(range);
  const series = [];
  for (const b of bs) {
    const [orders, pos, expense, customers] = await Promise.all([
      prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: b.from, lt: b.to }, status: { not: "CANCELLED" } } }),
      prisma.pOSSale.aggregate({ _sum: { total: true }, where: { createdAt: { gte: b.from, lt: b.to } } }),
      prisma.expense.aggregate({ _sum: { amount: true }, where: { date: { gte: b.from, lt: b.to } } }),
      prisma.customer.count({ where: { createdAt: { gte: b.from, lt: b.to } } }),
    ]);
    const sales = (orders._sum.total ?? 0) + (pos._sum.total ?? 0);
    const exp = expense._sum.amount ?? 0;
    series.push({
      label: b.label,
      revenue: Math.round(sales / 100),
      expenses: Math.round(exp / 100),
      profit: Math.round((sales - exp) / 100),
      orders: orders._count,
      customers,
    });
  }

  const productPerf = await prisma.product.findMany({
    orderBy: { soldCount: "desc" }, take: 8,
    select: { name: true, soldCount: true, sellingPrice: true },
  });

  return {
    series,
    productPerformance: productPerf.map((p) => ({ name: p.name, sold: p.soldCount, revenue: Math.round((p.soldCount * p.sellingPrice) / 100) })),
  };
}
