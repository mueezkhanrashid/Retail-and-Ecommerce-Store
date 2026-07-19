import { prisma } from "@/lib/prisma";

/**
 * Post a balanced double-entry journal entry and update account balances.
 * lines: each line is either a debit or a credit (in minor units / paisa).
 * Accounts are referenced by their `code` (chart of accounts).
 */
export async function postJournal(
  reference: string,
  description: string,
  lines: { code: string; debit?: number; credit?: number }[]
) {
  const totalDr = lines.reduce((s, l) => s + (l.debit ?? 0), 0);
  const totalCr = lines.reduce((s, l) => s + (l.credit ?? 0), 0);
  if (totalDr !== totalCr) {
    // Don't break the sale on an imbalance; log and skip posting.
    console.warn(`[accounting] Skipping unbalanced journal ${reference}: Dr ${totalDr} != Cr ${totalCr}`);
    return null;
  }
  if (totalDr === 0) return null;

  const accounts = await prisma.account.findMany({ where: { code: { in: lines.map((l) => l.code) } } });
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  // Ensure all referenced accounts exist
  if (lines.some((l) => !byCode.get(l.code))) {
    console.warn(`[accounting] Missing accounts for journal ${reference}`);
    return null;
  }

  // Avoid duplicate postings for the same reference
  const existing = await prisma.journalEntry.findUnique({ where: { reference } });
  if (existing) return existing;

  const entry = await prisma.journalEntry.create({
    data: {
      reference,
      description,
      lines: { create: lines.map((l) => ({ accountId: byCode.get(l.code)!.id, debit: l.debit ?? 0, credit: l.credit ?? 0 })) },
    },
  });

  // Update running account balances (Dr increases assets/expenses, Cr increases liabilities/equity/income)
  for (const l of lines) {
    const acc = byCode.get(l.code)!;
    const sign = ["ASSET", "EXPENSE"].includes(acc.type) ? 1 : -1;
    const delta = sign * ((l.debit ?? 0) - (l.credit ?? 0));
    await prisma.account.update({ where: { id: acc.id }, data: { balance: { increment: delta } } });
  }

  return entry;
}

/** Standard posting for a completed sale (POS or online). */
export async function postSaleJournal(reference: string, total: number, tax: number, cogs: number, paid: boolean) {
  const net = total - tax;
  const lines = [
    { code: paid ? "1000" : "1200", debit: total }, // Cash or Accounts Receivable
    { code: "4000", credit: net },                  // Sales Revenue
  ];
  if (tax > 0) lines.push({ code: "2000", credit: tax }); // Tax payable (grouped under A/P)
  // COGS line (Dr COGS, Cr Inventory)
  if (cogs > 0) {
    lines.push({ code: "5000", debit: cogs });
    lines.push({ code: "1300", credit: cogs });
  }
  return postJournal(`JE-${reference}`, `Sale ${reference}`, lines);
}

/** Standard posting for an expense (Dr Operating Expenses, Cr Cash). */
export async function postExpenseJournal(reference: string, amount: number, byBank: boolean) {
  return postJournal(`JE-${reference}`, `Expense ${reference}`, [
    { code: "6000", debit: amount },
    { code: byBank ? "1010" : "1000", credit: amount },
  ]);
}
