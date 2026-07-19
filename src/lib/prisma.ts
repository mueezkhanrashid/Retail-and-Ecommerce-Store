import { PrismaClient } from "@prisma/client";
import { validateEnv } from "./env";

// Validate env once when the server module first loads.
validateEnv();

/**
 * Money is stored in minor units (paisa). Account/ledger balances and revenue
 * totals accumulate well past the 32-bit signed INT ceiling (~Rs 21.5M), so all
 * monetary columns use `BigInt` in the schema (SQLite stores these natively as
 * 8-byte integers; the previous `Int` columns overflowed and crashed journal
 * posting once balances grew).
 *
 * To keep the entire application/service layer working with plain JS `number`
 * (safe up to 2^53 paisa ≈ Rs 90 trillion) — both at the TYPE level and at
 * RUNTIME — a single Prisma client `result` extension below re-computes every
 * monetary field as `Number(...)`. This:
 *   • re-types the field as `number` (so existing arithmetic compiles), and
 *   • converts the `bigint` the engine returns into a `number` at runtime.
 * Write inputs still accept plain `number`; the Prisma engine coerces them to
 * BigInt for the column. No service code needed to change.
 */

// Safety net so any stray bigint still serialises to JSON instead of throwing.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(BigInt.prototype as any).toJSON = function () {
  const n = Number(this);
  return Number.isSafeInteger(n) ? n : this.toString();
};

// Recursively convert every bigint in a value to a (safe) number. Used to
// normalise aggregate/groupBy results, which the `result` extension below does
// NOT cover (it only re-types model field reads). Prisma's `_sum`/`_avg`/`_min`/
// `_max` over BigInt columns return real `bigint` at runtime even though their
// TS types claim `number`, so without this they would crash any float math
// (e.g. `value / 100`, `* 0.17`) with "Cannot mix BigInt and other types".
function deepBigintToNumber(value: unknown): unknown {
  if (typeof value === "bigint") {
    const n = Number(value);
    return Number.isSafeInteger(n) ? n : value.toString();
  }
  if (Array.isArray(value)) return value.map(deepBigintToNumber);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = deepBigintToNumber(v);
    }
    return out;
  }
  return value;
}

const AGGREGATE_OPS = new Set(["aggregate", "groupBy", "count"]);

function createClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          const result = await query(args);
          // Only aggregate-style results need post-processing; plain field reads
          // are handled (and re-typed) by the `result` extension below.
          return AGGREGATE_OPS.has(operation) ? deepBigintToNumber(result) : result;
        },
      },
    },
    result: {
      product: {
        costPrice: { needs: { costPrice: true }, compute: (row: { costPrice: bigint | number }): number => Number(row.costPrice) },
        sellingPrice: { needs: { sellingPrice: true }, compute: (row: { sellingPrice: bigint | number }): number => Number(row.sellingPrice) },
      },
      customer: {
        totalSpent: { needs: { totalSpent: true }, compute: (row: { totalSpent: bigint | number }): number => Number(row.totalSpent) },
        storeCredit: { needs: { storeCredit: true }, compute: (row: { storeCredit: bigint | number }): number => Number(row.storeCredit) },
      },
      giftCard: {
        initialAmount: { needs: { initialAmount: true }, compute: (row: { initialAmount: bigint | number }): number => Number(row.initialAmount) },
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      walletTransaction: {
        amount: { needs: { amount: true }, compute: (row: { amount: bigint | number }): number => Number(row.amount) },
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      customerLedger: {
        debit: { needs: { debit: true }, compute: (row: { debit: bigint | number }): number => Number(row.debit) },
        credit: { needs: { credit: true }, compute: (row: { credit: bigint | number }): number => Number(row.credit) },
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      supplier: {
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      supplierLedger: {
        debit: { needs: { debit: true }, compute: (row: { debit: bigint | number }): number => Number(row.debit) },
        credit: { needs: { credit: true }, compute: (row: { credit: bigint | number }): number => Number(row.credit) },
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      purchaseOrder: {
        subtotal: { needs: { subtotal: true }, compute: (row: { subtotal: bigint | number }): number => Number(row.subtotal) },
        tax: { needs: { tax: true }, compute: (row: { tax: bigint | number }): number => Number(row.tax) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
        amountPaid: { needs: { amountPaid: true }, compute: (row: { amountPaid: bigint | number }): number => Number(row.amountPaid) },
      },
      purchaseOrderItem: {
        unitCost: { needs: { unitCost: true }, compute: (row: { unitCost: bigint | number }): number => Number(row.unitCost) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
      },
      order: {
        subtotal: { needs: { subtotal: true }, compute: (row: { subtotal: bigint | number }): number => Number(row.subtotal) },
        discount: { needs: { discount: true }, compute: (row: { discount: bigint | number }): number => Number(row.discount) },
        tax: { needs: { tax: true }, compute: (row: { tax: bigint | number }): number => Number(row.tax) },
        shipping: { needs: { shipping: true }, compute: (row: { shipping: bigint | number }): number => Number(row.shipping) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
      },
      orderItem: {
        unitPrice: { needs: { unitPrice: true }, compute: (row: { unitPrice: bigint | number }): number => Number(row.unitPrice) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
      },
      pOSSale: {
        subtotal: { needs: { subtotal: true }, compute: (row: { subtotal: bigint | number }): number => Number(row.subtotal) },
        discount: { needs: { discount: true }, compute: (row: { discount: bigint | number }): number => Number(row.discount) },
        tax: { needs: { tax: true }, compute: (row: { tax: bigint | number }): number => Number(row.tax) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
        amountPaid: { needs: { amountPaid: true }, compute: (row: { amountPaid: bigint | number }): number => Number(row.amountPaid) },
        changeDue: { needs: { changeDue: true }, compute: (row: { changeDue: bigint | number }): number => Number(row.changeDue) },
      },
      pOSSaleItem: {
        unitPrice: { needs: { unitPrice: true }, compute: (row: { unitPrice: bigint | number }): number => Number(row.unitPrice) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
      },
      invoice: {
        subtotal: { needs: { subtotal: true }, compute: (row: { subtotal: bigint | number }): number => Number(row.subtotal) },
        discount: { needs: { discount: true }, compute: (row: { discount: bigint | number }): number => Number(row.discount) },
        tax: { needs: { tax: true }, compute: (row: { tax: bigint | number }): number => Number(row.tax) },
        total: { needs: { total: true }, compute: (row: { total: bigint | number }): number => Number(row.total) },
      },
      account: {
        balance: { needs: { balance: true }, compute: (row: { balance: bigint | number }): number => Number(row.balance) },
      },
      journalLine: {
        debit: { needs: { debit: true }, compute: (row: { debit: bigint | number }): number => Number(row.debit) },
        credit: { needs: { credit: true }, compute: (row: { credit: bigint | number }): number => Number(row.credit) },
      },
      expense: {
        amount: { needs: { amount: true }, compute: (row: { amount: bigint | number }): number => Number(row.amount) },
      },
      returnRequest: {
        refundAmount: { needs: { refundAmount: true }, compute: (row: { refundAmount: bigint | number }): number => Number(row.refundAmount) },
      },
      returnItem: {
        unitPrice: { needs: { unitPrice: true }, compute: (row: { unitPrice: bigint | number }): number => Number(row.unitPrice) },
      },
      bundle: {
        price: { needs: { price: true }, compute: (row: { price: bigint | number }): number => Number(row.price) },
      },
      coupon: {
        minSubtotal: { needs: { minSubtotal: true }, compute: (row: { minSubtotal: bigint | number }): number => Number(row.minSubtotal) },
        maxDiscount: { needs: { maxDiscount: true }, compute: (row: { maxDiscount: bigint | number }): number => Number(row.maxDiscount) },
      },
      couponRedemption: {
        amount: { needs: { amount: true }, compute: (row: { amount: bigint | number }): number => Number(row.amount) },
      },
      referral: {
        refereeReward: { needs: { refereeReward: true }, compute: (row: { refereeReward: bigint | number }): number => Number(row.refereeReward) },
        referrerReward: { needs: { referrerReward: true }, compute: (row: { referrerReward: bigint | number }): number => Number(row.referrerReward) },
      },
    },
  });
}

type ExtendedClient = ReturnType<typeof createClient>;

const globalForPrisma = globalThis as unknown as { prisma?: ExtendedClient };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
