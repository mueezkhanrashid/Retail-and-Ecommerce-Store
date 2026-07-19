import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { broadcast } from "@/server/realtime";
import { postJournal } from "./accounting";
import { formatMoney } from "@/lib/utils";

/**
 * Verify an HMAC-SHA256 signature for a gateway webhook payload.
 * Gateways (Easypaisa/JazzCash/bank) sign the raw body with a shared secret.
 */
export function verifySignature(rawBody: string, signature: string | null, secret?: string): boolean {
  if (!secret) return true; // no secret configured → accept (demo mode)
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export interface PaymentNotification {
  orderNumber: string;
  status: "PAID" | "FAILED";
  provider: string;          // EASYPAISA, JAZZCASH, BANK, ...
  providerRef?: string;
  amount?: number;           // PKR minor units (optional verification)
}

/**
 * Apply a payment result to an order. Idempotent: a second PAID callback is a no-op.
 * Marks order paid, settles the customer ledger, posts a payment journal entry,
 * notifies + broadcasts in real time.
 */
export async function applyPayment(p: PaymentNotification) {
  const order = await prisma.order.findUnique({ where: { orderNumber: p.orderNumber }, include: { customer: true } });
  if (!order) return { ok: false, error: "Order not found" };

  if (p.status === "FAILED") {
    await prisma.notification.create({ data: { type: "PAYMENT", title: "Payment failed", body: `${order.orderNumber} via ${p.provider}`, link: "/admin/orders" } });
    broadcast({ type: "PAYMENT", title: "Payment failed", body: `${order.orderNumber}`, link: "/admin/orders" });
    return { ok: true, idempotent: false, status: "FAILED" };
  }

  // Idempotency guard
  if (order.paymentStatus === "PAID") return { ok: true, idempotent: true, status: "PAID" };

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus: "PAID", paymentMethod: p.provider, status: order.status === "PENDING" ? "CONFIRMED" : order.status },
  });
  await prisma.invoice.updateMany({ where: { orderId: order.id }, data: { status: "PAID" } });

  // Settle customer ledger (they had owed `total`)
  if (order.customerId) {
    const last = await prisma.customerLedger.findFirst({ where: { customerId: order.customerId }, orderBy: { date: "desc" } });
    const balance = (last?.balance ?? 0) - order.total;
    await prisma.customerLedger.create({ data: { customerId: order.customerId, description: `Payment received — ${order.orderNumber} (${p.provider})`, credit: order.total, balance } });
  }

  // Journal: Dr Cash, Cr Accounts Receivable
  await postJournal(`JE-PAY-${order.orderNumber}`, `Payment ${order.orderNumber}`, [
    { code: "1000", debit: order.total },
    { code: "1200", credit: order.total },
  ]);

  await prisma.notification.create({ data: { type: "PAYMENT", title: "Payment received", body: `${order.orderNumber} — ${formatMoney(order.total)} via ${p.provider}`, link: "/admin/orders" } });
  broadcast({ type: "PAYMENT", title: "Payment received", body: `${order.orderNumber} — ${formatMoney(order.total)} (${p.provider})`, link: "/admin/orders" });
  await prisma.auditLog.create({ data: { action: "PAYMENT", entity: "Order", entityId: order.id, detail: `${p.provider} ${p.providerRef ?? ""}`.trim() } });

  return { ok: true, idempotent: false, status: "PAID" };
}
