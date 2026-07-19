import { prisma } from "@/lib/prisma";

/**
 * ============================================================
 *  CREDIT (buy-now-pay-later) service
 * ------------------------------------------------------------
 *  A customer with an admin-granted credit limit can owe an outstanding
 *  `creditBalance`. They pay it down in installments:
 *   - a CUSTOMER submits a payment with a screenshot → PENDING → admin confirms
 *   - an ADMIN records a payment directly → CONFIRMED immediately
 *  Confirming a payment reduces the customer's outstanding balance (never below 0)
 *  and writes a customer-ledger credit entry. Everything is in paisa.
 * ============================================================
 */

export interface SubmitPaymentInput {
  customerId: string;
  amount: number; // paisa
  method: string; // EASYPAISA, JAZZCASH, CASH, BANK
  reference?: string;
  proof?: string;
  note?: string;
  source: "CUSTOMER" | "ADMIN";
}

/** Create a credit payment. Admin-recorded payments are auto-confirmed. */
export async function submitCreditPayment(input: SubmitPaymentInput) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Enter a valid amount.");
  const customer = await prisma.customer.findUnique({ where: { id: input.customerId }, select: { id: true, creditBalance: true } });
  if (!customer) throw new Error("Customer not found.");

  const status = input.source === "ADMIN" ? "CONFIRMED" : "PENDING";
  const payment = await prisma.creditPayment.create({
    data: {
      customerId: input.customerId,
      amount: input.amount,
      method: input.method,
      reference: input.reference || null,
      proof: input.proof || null,
      note: input.note || null,
      source: input.source,
      status,
      confirmedAt: status === "CONFIRMED" ? new Date() : null,
    },
  });

  if (status === "CONFIRMED") await applyConfirmedPayment(payment.id);
  return payment;
}

/** Admin confirms a pending customer-submitted payment. */
export async function confirmCreditPayment(paymentId: string) {
  const payment = await prisma.creditPayment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === "CONFIRMED") return { ok: true, alreadyConfirmed: true };
  if (payment.status === "REJECTED") throw new Error("This payment was rejected.");
  await prisma.creditPayment.update({ where: { id: paymentId }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
  await applyConfirmedPayment(paymentId);
  return { ok: true };
}

export async function rejectCreditPayment(paymentId: string, note?: string) {
  const payment = await prisma.creditPayment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === "CONFIRMED") throw new Error("Can't reject an already-confirmed payment.");
  await prisma.creditPayment.update({ where: { id: paymentId }, data: { status: "REJECTED", note: note || payment.note } });
  return { ok: true };
}

/** Reduce the customer's outstanding balance + write a ledger credit entry. */
async function applyConfirmedPayment(paymentId: string) {
  const payment = await prisma.creditPayment.findUnique({ where: { id: paymentId } });
  if (!payment) return;
  const customer = await prisma.customer.findUnique({ where: { id: payment.customerId }, select: { creditBalance: true } });
  const outstanding = Number(customer?.creditBalance ?? 0);
  const applied = Math.min(outstanding, Number(payment.amount)); // never over-pay the balance
  const newBalance = outstanding - applied;

  await prisma.customer.update({ where: { id: payment.customerId }, data: { creditBalance: newBalance } });

  const lastLedger = await prisma.customerLedger.findFirst({ where: { customerId: payment.customerId }, orderBy: { date: "desc" } });
  const ledgerBalance = (Number(lastLedger?.balance ?? 0)) - applied;
  await prisma.customerLedger.create({
    data: {
      customerId: payment.customerId,
      description: `Credit payment (${payment.method})${payment.reference ? ` · ${payment.reference}` : ""}`,
      debit: 0,
      credit: applied,
      balance: ledgerBalance,
    },
  });

  await prisma.notification.create({
    data: { type: "PAYMENT", title: "Credit payment received", body: `Rs ${(applied / 100).toLocaleString()} applied to a customer's balance.`, link: "/admin/customers" },
  });
}

/** Summary numbers for a customer's credit standing. */
export async function getCreditSummary(customerId: string) {
  const c = await prisma.customer.findUnique({ where: { id: customerId }, select: { creditLimit: true, creditBalance: true } });
  const limit = Number(c?.creditLimit ?? 0);
  const balance = Number(c?.creditBalance ?? 0);
  return { limit, balance, available: Math.max(0, limit - balance) };
}
