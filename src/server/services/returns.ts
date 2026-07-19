import { prisma } from "@/lib/prisma";
import { addStock } from "./inventory";
import { postJournal } from "./accounting";
import { recalcMembership } from "./loyalty";
import { broadcast } from "@/server/realtime";
import { formatMoney } from "@/lib/utils";

/**
 * Complete a return/refund with full data-flow integrity:
 *  - restock returned items
 *  - reverse the customer ledger (credit back what they owed / paid)
 *  - claw back loyalty points earned on the order + recalc tier
 *  - post a reversing journal entry (Dr Sales Returns/Revenue, Cr Cash or A/R; reverse COGS)
 *  - mark the order REFUNDED/RETURNED + notify/broadcast
 */
export async function completeReturn(returnId: string) {
  const ret = await prisma.returnRequest.findUnique({
    where: { id: returnId },
    include: {
      items: true,
      order: { include: { items: { include: { product: { select: { costPrice: true } } } }, customer: true } },
    },
  });
  if (!ret) return { ok: false, error: "Return not found" };
  if (ret.status === "COMPLETED") return { ok: false, error: "Return already completed" };

  const order = ret.order;
  const branch = await prisma.branch.findFirst();

  // 1. Restock returned items — prefer the specific line items the customer
  // requested (partial returns); fall back to the whole order for legacy/admin
  // returns that have no itemized lines.
  const restockList = ret.items.length
    ? ret.items.filter((i) => i.productId).map((i) => ({ productId: i.productId as string, quantity: i.quantity }))
    : (order?.items ?? []).map((i) => ({ productId: i.productId, quantity: i.quantity }));
  if (branch) {
    for (const item of restockList) {
      await addStock(item.productId, branch.id, item.quantity, "RETURN", ret.rmaNumber);
    }
  }

  // Whether this is a partial return (specific line items) or a whole-order one.
  const isPartial = ret.items.length > 0;
  const refund = ret.refundAmount > 0 ? ret.refundAmount : order?.total ?? 0;

  if (order) {
    // Proportion of the order being refunded (partial returns refund only the
    // returned items' value). Used to scale tax, loyalty & totalSpent clawback.
    const orderNet = order.subtotal - order.discount; // pre-tax, pre-shipping value of goods
    const proportion = orderNet > 0 ? Math.min(1, refund / orderNet) : 1;

    // 2. Reverse customer ledger + loyalty
    if (order.customerId) {
      const last = await prisma.customerLedger.findFirst({ where: { customerId: order.customerId }, orderBy: { date: "desc" } });
      const balance = (last?.balance ?? 0) - refund;
      await prisma.customerLedger.create({
        data: { customerId: order.customerId, description: `Refund — ${ret.rmaNumber} (order ${order.orderNumber})`, credit: refund, balance },
      });
      // claw back loyalty & spend proportional to the refunded amount (1 pt / Rs 100 basis)
      const spendClawback = Math.min(order.total, Math.round(order.total * proportion));
      const points = Math.floor(spendClawback / 10000);
      if (points > 0 || spendClawback > 0) {
        await prisma.customer.update({ where: { id: order.customerId }, data: { loyaltyPoints: { decrement: points }, totalSpent: { decrement: spendClawback } } });
        if (points > 0) await prisma.loyaltyTransaction.create({ data: { customerId: order.customerId, points: -points, type: "REDEEM", reason: `Refund ${ret.rmaNumber}` } });
        await recalcMembership(order.customerId);
      }
    }

    // 3. Reversing journal entry — all amounts scoped to what is actually refunded.
    // COGS: for partial returns use only the returned items' cost; else whole order.
    const costByProduct = new Map(order.items.map((it) => [it.productId, it.product?.costPrice ?? 0]));
    const cogs = isPartial
      ? ret.items.reduce((s, it) => s + (it.productId ? (costByProduct.get(it.productId) ?? 0) : 0) * it.quantity, 0)
      : order.items.reduce((s, it) => s + (it.product?.costPrice ?? 0) * it.quantity, 0);
    // Tax embedded in the refund, proportional to the order's tax.
    const tax = Math.min(refund, Math.round(order.tax * proportion));
    const net = Math.max(0, refund - tax); // net sales revenue reversed
    const lines = [
      { code: "4000", debit: net }, // reverse Sales Revenue (net of tax)
      { code: order.paymentStatus === "PAID" ? "1000" : "1200", credit: refund }, // give back Cash or clear A/R
    ];
    if (tax > 0) lines.push({ code: "2000", debit: tax }); // reverse tax payable
    if (cogs > 0) {
      lines.push({ code: "1300", debit: cogs }); // inventory back
      lines.push({ code: "5000", credit: cogs }); // reverse COGS
    }
    await postJournal(`JE-REF-${ret.rmaNumber}`, `Refund ${ret.rmaNumber}`, lines);

    // 4. Mark order. A partial refund keeps the order in a PARTIAL/DELIVERED
    // state (the customer kept some items); a full-value refund marks it RETURNED.
    const fullRefund = refund >= order.total || (!isPartial);
    if (fullRefund) {
      await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUNDED", status: "RETURNED" } });
      await prisma.invoice.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED" } });
    } else {
      await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: "PARTIAL" } });
    }
  }

  const updated = await prisma.returnRequest.update({ where: { id: returnId }, data: { status: "COMPLETED" } });
  await prisma.notification.create({ data: { type: "ORDER", title: "Return completed", body: `${ret.rmaNumber} refunded ${formatMoney(refund)}`, link: "/admin/returns" } });
  broadcast({ type: "ORDER", title: "Return completed", body: `${ret.rmaNumber} — ${formatMoney(refund)} refunded`, link: "/admin/returns" });
  await prisma.auditLog.create({ data: { action: "RETURN_COMPLETE", entity: "ReturnRequest", entityId: returnId, detail: `${ret.rmaNumber} ${formatMoney(refund)}` } });

  return { ok: true, refund };
}
