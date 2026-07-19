import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("accounting.read");
    if (error) return error;
    const entries = await prisma.journalEntry.findMany({
      include: { lines: { include: { account: { select: { code: true, name: true } } } } },
      orderBy: { date: "desc" }, take: 60,
    });
    // Trial balance
    const accounts = await prisma.account.findMany({ include: { lines: true }, orderBy: { code: "asc" } });
    const trial = accounts.map((a) => {
      const debit = a.lines.reduce((s, l) => s + l.debit, 0);
      const credit = a.lines.reduce((s, l) => s + l.credit, 0);
      return { code: a.code, name: a.name, type: a.type, debit, credit };
    });
    return ok({ entries, trial });
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  description: z.string().min(2),
  lines: z.array(z.object({ accountId: z.string(), debit: z.number().int().default(0), credit: z.number().int().default(0) })).min(2),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("accounting.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const totalDr = input.lines.reduce((s, l) => s + l.debit, 0);
    const totalCr = input.lines.reduce((s, l) => s + l.credit, 0);
    if (totalDr !== totalCr) return handleError(new Error("Debits must equal credits"));
    const count = await prisma.journalEntry.count();
    const entry = await prisma.journalEntry.create({
      data: { reference: `JE-M${5000 + count + 1}`, description: input.description, lines: { create: input.lines } },
    });
    return ok(entry, { status: 201 });
  } catch (e) { return handleError(e); }
}
