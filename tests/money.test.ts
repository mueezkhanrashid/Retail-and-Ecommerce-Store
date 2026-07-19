import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma";

/**
 * Regression guard for the BigInt money migration.
 * Money is stored in paisa in BigInt columns (was Int, which overflowed the
 * 32-bit ceiling ~Rs 21.5M and crashed journal posting). These tests assert
 * that monetary reads and aggregates come back as plain JS `number`, that
 * values past the old INT limit round-trip correctly, and that float math on
 * aggregates does not throw "Cannot mix BigInt and other types".
 */

const OLD_INT_MAX = 2147483647;

test("Product.sellingPrice reads back as a number (not bigint)", async () => {
  const p = await prisma.product.findFirst({ select: { sellingPrice: true } });
  assert.ok(p, "expected at least one seeded product");
  assert.equal(typeof p!.sellingPrice, "number");
});

test("Account.balance can hold values past the old 32-bit INT limit", async () => {
  // Use a throwaway account to avoid disturbing the seeded chart of accounts.
  const code = "ZTEST-" + Date.now();
  const big = OLD_INT_MAX + 5_000_000_000; // ~Rs 71.5M in paisa, well over old INT max
  const created = await prisma.account.create({
    data: { code, name: "BigInt Regression", type: "ASSET", balance: big },
  });
  try {
    assert.equal(typeof created.balance, "number");
    const read = await prisma.account.findUnique({ where: { id: created.id } });
    assert.equal(read!.balance, big, "value past INT max must round-trip exactly");
    // arithmetic with floats must not throw
    const withTax = read!.balance * 1.17;
    assert.ok(Number.isFinite(withTax));
  } finally {
    await prisma.account.delete({ where: { id: created.id } });
  }
});

test("Aggregate _sum over a BigInt column returns a number usable in float math", async () => {
  const agg = await prisma.order.aggregate({ _sum: { total: true } });
  const sum = agg._sum.total ?? 0;
  assert.equal(typeof sum, "number");
  // The exact operation that previously crashed: dividing an aggregate by 100.
  const inRupees = Math.round(sum / 100);
  assert.ok(Number.isFinite(inRupees));
});

test("Trial balance (journal lines) is balanced and numeric", async () => {
  const lines = await prisma.journalLine.findMany({ select: { debit: true, credit: true } });
  let debit = 0;
  let credit = 0;
  for (const l of lines) {
    assert.equal(typeof l.debit, "number");
    assert.equal(typeof l.credit, "number");
    debit += l.debit;
    credit += l.credit;
  }
  assert.equal(debit, credit, "journal must balance");
});

test.after(async () => {
  await prisma.$disconnect();
});
