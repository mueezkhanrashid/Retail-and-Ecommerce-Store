import { prisma } from "@/lib/prisma";

function startOf(period: "day" | "week" | "month") {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (period === "week") d.setDate(d.getDate() - 7);
  if (period === "month") d.setMonth(d.getMonth() - 1);
  return d;
}

async function salesBetween(from: Date, branchId?: string | null) {
  const branchFilter = branchId ? { branchId } : {};
  const [orders, pos] = await Promise.all([
    prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: from }, status: { not: "CANCELLED" }, ...branchFilter } }),
    prisma.pOSSale.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: from }, status: "COMPLETED", ...branchFilter } }),
  ]);
  return {
    total: (orders._sum.total ?? 0) + (pos._sum.total ?? 0),
    count: orders._count + pos._count,
  };
}

export async function getDashboardStats(branchId?: string | null) {
  const branchFilter = branchId ? { branchId } : {};
  const [today, week, month] = await Promise.all([
    salesBetween(startOf("day"), branchId),
    salesBetween(startOf("week"), branchId),
    salesBetween(startOf("month"), branchId),
  ]);

  const monthFrom = startOf("month");
  const [expenseAgg, productCount, customerCount, orderCount, lowStock] = await Promise.all([
    prisma.expense.aggregate({ _sum: { amount: true }, where: { date: { gte: monthFrom } } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.customer.count(),
    prisma.order.count({ where: branchFilter }),
    prisma.stockLevel.findMany({
      where: { quantity: { lte: 12 }, ...branchFilter },
      include: { product: { select: { name: true, sku: true, reorderLevel: true } } },
      orderBy: { quantity: "asc" },
      take: 8,
    }),
  ]);

  const expenses = expenseAgg._sum.amount ?? 0;
  const revenue = month.total;
  const profit = revenue - expenses;

  const recentOrders = await prisma.order.findMany({
    take: 6,
    where: branchFilter,
    orderBy: { createdAt: "desc" },
    include: { customer: { select: { name: true } } },
  });

  const topProducts = await prisma.product.findMany({
    take: 6,
    orderBy: { soldCount: "desc" },
    select: { id: true, name: true, soldCount: true, sellingPrice: true, images: { take: 1 } },
  });

  return {
    todaySales: today.total,
    weekSales: week.total,
    monthSales: month.total,
    revenue,
    expenses,
    profit,
    orders: orderCount,
    products: productCount,
    customers: customerCount,
    todayOrders: today.count,
    lowStock: lowStock.map((s) => ({
      product: s.product.name,
      sku: s.product.sku,
      quantity: s.quantity,
      reorderLevel: s.product.reorderLevel,
    })),
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customer: o.customer?.name ?? "Guest",
      total: o.total,
      status: o.status,
      createdAt: o.createdAt,
    })),
    topProducts: topProducts.map((p) => ({
      id: p.id,
      name: p.name,
      soldCount: p.soldCount,
      price: p.sellingPrice,
      image: p.images[0]?.url ?? null,
    })),
  };
}

export async function getSalesChart(days = 14, branchId?: string | null) {
  const branchFilter = branchId ? { branchId } : {};
  const out: { date: string; sales: number; orders: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - i);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);

    const [orders, pos] = await Promise.all([
      prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: from, lt: to }, status: { not: "CANCELLED" }, ...branchFilter } }),
      prisma.pOSSale.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: from, lt: to }, ...branchFilter } }),
    ]);
    out.push({
      date: from.toLocaleDateString("en-PK", { month: "short", day: "numeric" }),
      sales: Math.round(((orders._sum.total ?? 0) + (pos._sum.total ?? 0)) / 100),
      orders: orders._count + pos._count,
    });
  }
  return out;
}

export async function getCategoryChart() {
  const cats = await prisma.category.findMany({
    where: { parentId: { not: null } },
    include: { products: { select: { stock: { select: { quantity: true } } } } },
  });
  return cats
    .map((c) => ({
      name: c.name,
      value: c.products.reduce((s, p) => s + p.stock.reduce((a, b) => a + b.quantity, 0), 0),
    }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
}
