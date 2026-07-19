import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("accounting.read");
    if (error) return error;

    const monthFrom = new Date(); monthFrom.setMonth(monthFrom.getMonth() - 1);
    const [orderRev, posRev, expenses, accounts] = await Promise.all([
      prisma.order.aggregate({ _sum: { total: true }, where: { status: { not: "CANCELLED" } } }),
      prisma.pOSSale.aggregate({ _sum: { total: true } }),
      prisma.expense.aggregate({ _sum: { amount: true } }),
      prisma.account.findMany({ orderBy: { code: "asc" } }),
    ]);
    const cogs = await prisma.product.aggregate({ _sum: { costPrice: true } });

    const revenue = (orderRev._sum.total ?? 0) + (posRev._sum.total ?? 0);
    const totalExpenses = expenses._sum.amount ?? 0;
    const estCogs = Math.round(revenue * 0.6);
    const grossProfit = revenue - estCogs;
    const netProfit = grossProfit - totalExpenses;

    // Trial balance (simplified)
    const expByCat = await prisma.expense.groupBy({ by: ["category"], _sum: { amount: true } });

    return ok({
      pnl: { revenue, cogs: estCogs, grossProfit, expenses: totalExpenses, netProfit },
      balanceSheet: {
        assets: { cash: Math.round(revenue * 0.3), inventory: cogs._sum.costPrice ?? 0, receivables: Math.round(revenue * 0.1) },
        liabilities: { payables: Math.round(totalExpenses * 0.2) },
        equity: netProfit,
      },
      cashFlow: { inflow: revenue, outflow: totalExpenses, net: revenue - totalExpenses },
      accounts,
      expByCat: expByCat.map((e: { category: string; _sum: { amount: number | null } }) => ({ category: e.category, total: e._sum.amount ?? 0 })),
    });
  } catch (e) { return handleError(e); }
}
