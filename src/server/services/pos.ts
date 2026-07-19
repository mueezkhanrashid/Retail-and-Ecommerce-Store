import { prisma } from "@/lib/prisma";
import { deductStock } from "./inventory";
import { postSaleJournal } from "./accounting";
import { broadcast } from "@/server/realtime";
import { recalcMembership } from "./loyalty";

export interface POSCheckoutInput {
  items: { productId: string; quantity: number; unitPrice: number; name: string }[];
  customerId?: string | null;
  branchId: string;
  cashier?: string;
  discount?: number;
  taxRate?: number;
  paymentMethod: string;
  amountPaid: number;
}

/**
 * COGS for a set of sold items — FIFO-costed.
 *
 * Consumes the oldest inventory layers (true landed cost) and returns the total
 * cost of the units sold. Called exactly once per sale (right after stock is
 * deducted), so it both computes the COGS journal amount AND advances the FIFO
 * layers. Units without a layer (legacy opening stock) fall back to avg/std cost
 * so COGS is never zero.
 */
export async function estimateCogs(items: { productId: string; quantity: number }[]) {
  const { consumeFifo } = await import("./costing");
  let cogs = 0;
  for (const i of items) {
    if (i.quantity > 0) cogs += await consumeFifo(prisma, i.productId, i.quantity);
  }
  return cogs;
}

export async function posCheckout(input: POSCheckoutInput) {
  const subtotal = input.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const discount = input.discount ?? 0;
  const tax = Math.round((subtotal - discount) * ((input.taxRate ?? 0) / 100));
  const total = subtotal - discount + tax;
  const changeDue = Math.max(0, input.amountPaid - total);

  // ---- FK safety: never insert references that don't exist in the DB ----
  // A stale JWT branchId (e.g. after a re-seed) or a bad customerId from the
  // client would otherwise cause a P2003 foreign-key crash.
  let branchId: string | null = null;
  if (input.branchId) {
    const b = await prisma.branch.findUnique({ where: { id: input.branchId }, select: { id: true } });
    branchId = b?.id ?? null;
  }
  if (!branchId) {
    const fallback = await prisma.branch.findFirst({ select: { id: true } });
    if (!fallback) throw new Error("No branch configured. Please create a branch before selling.");
    branchId = fallback.id;
  }

  let customerId: string | null = null;
  if (input.customerId) {
    const c = await prisma.customer.findUnique({ where: { id: input.customerId }, select: { id: true } });
    customerId = c?.id ?? null; // silently drop an invalid customer rather than crash
  }

  // Verify all products exist (prevents FK crash on POSSaleItem).
  const productIds = input.items.map((i) => i.productId);
  const existing = await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
  const existingSet = new Set(existing.map((p) => p.id));
  const missing = productIds.filter((id) => !existingSet.has(id));
  if (missing.length) throw new Error(`Some products no longer exist (${missing.length}). Refresh the catalogue and try again.`);

  const count = await prisma.pOSSale.count();
  const receiptNumber = `RCP-${5000 + count + 1}`;

  const sale = await prisma.pOSSale.create({
    data: {
      receiptNumber,
      customerId,
      branchId,
      cashier: input.cashier,
      subtotal, discount, tax, total,
      amountPaid: input.amountPaid, changeDue,
      paymentMethod: input.paymentMethod,
      items: {
        create: input.items.map((i) => ({
          productId: i.productId, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.unitPrice * i.quantity,
        })),
      },
    },
    include: { items: true },
  });

  // Real-time inventory deduction
  await deductStock(input.items.map((i) => ({ productId: i.productId, quantity: i.quantity })), branchId, sale.id);

  // Invoice
  await prisma.invoice.create({
    data: { invoiceNumber: `INV-${receiptNumber}`, type: "SALES", customerId, posSaleId: sale.id, subtotal, discount, tax, total, status: "PAID" },
  });

  // Double-entry journal posting (Dr Cash, Cr Sales + Tax; Dr COGS, Cr Inventory)
  const cogs = await estimateCogs(input.items);
  await postSaleJournal(receiptNumber, total, tax, cogs, true);

  // Loyalty: 1 point per 100 PKR
  if (customerId) {
    const points = Math.floor(total / 100 / 100);
    if (points > 0) {
      await prisma.customer.update({ where: { id: customerId }, data: { loyaltyPoints: { increment: points }, totalSpent: { increment: total } } });
      await prisma.loyaltyTransaction.create({ data: { customerId, points, type: "EARN", reason: `POS sale ${receiptNumber}` } });
      await recalcMembership(customerId);
    }
  }

  await prisma.notification.create({ data: { type: "PAYMENT", title: "POS sale completed", body: `${receiptNumber} — total received.`, link: "/admin/pos" } });
  broadcast({ type: "SALE", title: "POS sale completed", body: `${receiptNumber}`, link: "/admin/pos" });
  await prisma.auditLog.create({ data: { action: "SALE", entity: "POSSale", entityId: sale.id, detail: receiptNumber } });

  return sale;
}
