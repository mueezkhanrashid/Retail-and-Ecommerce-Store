import { prisma } from "@/lib/prisma";

/** Generate a human-friendly gift-card code like GIFT-XXXX-XXXX-XXXX. */
export function generateGiftCardCode() {
  const seg = () => Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "0");
  return `GIFT-${seg()}-${seg()}-${seg()}`;
}

/**
 * Credit a customer's store-credit wallet and write a running-balance ledger row.
 * All amounts in paisa. Returns the new balance.
 */
export async function creditWallet(
  customerId: string,
  amount: number,
  type: string,
  reason?: string,
  refs?: { giftCardId?: string; orderId?: string },
) {
  if (amount <= 0) return null;
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { storeCredit: true } });
  if (!customer) return null;
  const newBalance = Number(customer.storeCredit) + amount;
  await prisma.$transaction([
    prisma.customer.update({ where: { id: customerId }, data: { storeCredit: newBalance } }),
    prisma.walletTransaction.create({
      data: { customerId, amount, balance: newBalance, type, reason: reason ?? null, giftCardId: refs?.giftCardId ?? null, orderId: refs?.orderId ?? null },
    }),
  ]);
  return newBalance;
}

/**
 * Debit the wallet (e.g. paying with store credit). Guards against overdraft.
 * Returns { ok, balance } or { ok:false, error }.
 */
export async function debitWallet(customerId: string, amount: number, type: string, reason?: string, orderId?: string) {
  if (amount <= 0) return { ok: false as const, error: "Amount must be positive." };
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { storeCredit: true } });
  if (!customer) return { ok: false as const, error: "Customer not found." };
  const current = Number(customer.storeCredit);
  if (current < amount) return { ok: false as const, error: "Insufficient store credit." };
  const newBalance = current - amount;
  await prisma.$transaction([
    prisma.customer.update({ where: { id: customerId }, data: { storeCredit: newBalance } }),
    prisma.walletTransaction.create({ data: { customerId, amount: -amount, balance: newBalance, type, reason: reason ?? null, orderId: orderId ?? null } }),
  ]);
  return { ok: true as const, balance: newBalance };
}

/**
 * Redeem a gift card into a customer's wallet. Idempotent-ish: consumes the full
 * remaining balance and marks the card REDEEMED. Returns { ok, credited, balance }.
 */
export async function redeemGiftCard(rawCode: string, customerId: string) {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) return { ok: false as const, error: "Enter a gift card code." };

  const card = await prisma.giftCard.findUnique({ where: { code } });
  if (!card) return { ok: false as const, error: "Gift card not found." };
  if (card.status === "DISABLED") return { ok: false as const, error: "This gift card has been disabled." };
  if (card.status === "REDEEMED" || Number(card.balance) <= 0) return { ok: false as const, error: "This gift card has already been fully redeemed." };
  if (card.expiresAt && new Date() > card.expiresAt) {
    await prisma.giftCard.update({ where: { id: card.id }, data: { status: "EXPIRED" } });
    return { ok: false as const, error: "This gift card has expired." };
  }

  const credited = Number(card.balance);
  const newBalance = await creditWallet(customerId, credited, "GIFT_CARD", `Gift card ${card.code}`, { giftCardId: card.id });
  await prisma.giftCard.update({ where: { id: card.id }, data: { balance: 0, status: "REDEEMED" } });

  return { ok: true as const, credited, balance: newBalance ?? credited };
}
