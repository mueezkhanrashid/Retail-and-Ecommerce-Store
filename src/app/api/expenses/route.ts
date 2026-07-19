import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { postExpenseJournal } from "@/server/services/accounting";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("expenses.read");
    if (error) return error;
    const expenses = await prisma.expense.findMany({ orderBy: { date: "desc" }, take: 200 });
    const byCategory = await prisma.expense.groupBy({ by: ["category"], _sum: { amount: true } });
    return ok({ expenses, byCategory: byCategory.map(c => ({ category: c.category, total: c._sum.amount ?? 0 })) });
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  category: z.string(), description: z.string().min(2),
  amount: z.number().int().positive(), paidTo: z.string().optional(), method: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("expenses.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const expense = await prisma.expense.create({ data: input });
    await postExpenseJournal(`EXP-${expense.id.slice(-6)}`, expense.amount, expense.method === "BANK");
    return ok(expense, { status: 201 });
  } catch (e) { return handleError(e); }
}
