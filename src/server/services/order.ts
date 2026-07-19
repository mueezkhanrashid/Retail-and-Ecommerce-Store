import { prisma } from "@/lib/prisma";
import { deductStock } from "./inventory";
import { postSaleJournal } from "./accounting";
import { estimateCogs } from "./pos";
import { notifyOrderPlaced } from "./notify";
import { broadcast } from "@/server/realtime";
import { recalcMembership } from "./loyalty";
import { formatMoney } from "@/lib/utils";
import { estimatedDelivery } from "@/lib/shipping";
import { validateCoupon, redeemCoupon } from "./coupons";
import { qualifyReferral } from "./referrals";
import { debitWallet } from "./wallet";

export interface CreateOrderInput {
  // Client supplies productId + quantity only. Price & name are resolved
  // server-side to prevent price tampering. (unitPrice/name are ignored if sent.)
  items: { productId: string; quantity: number; unitPrice?: number; name?: string }[];
  customer: { name: string; email?: string; phone?: string; address?: string; city?: string };
  paymentMethod: string;
  channel?: "ONLINE" | "AI" | "WHATSAPP";
  couponCode?: string; // optional promo code, validated server-side
  useStoreCredit?: boolean; // apply the customer's wallet balance to the total
  paymentProof?: string; // uploaded screenshot URL (Easypaisa/JazzCash/Bank)
  paymentRef?: string;   // customer-entered transaction reference
  authedCustomerId?: string; // logged-in customer (required for CREDIT)
  deliveryInstructions?: string;
  isGift?: boolean;
  giftMessage?: string;
}

export interface OrderResult {
  ok: boolean;
  error?: string;
  order?: any;
}

/**
 * Single source of truth for creating a customer order (used by web checkout,
 * AI sales agent, and WhatsApp). Includes server-side price authority, stock
 * oversell guard, ledger, loyalty, journal posting, and notifications.
 */
export async function createOrder(input: CreateOrderInput): Promise<OrderResult> {
  if (!input.items?.length) return { ok: false, error: "No items in order." };
  const branch = await prisma.branch.findFirst();

  // --- Server-side price authority: resolve real prices, names & validity ---
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, sellingPrice: true, status: true },
  });
  const prodById = new Map(products.map((p) => [p.id, p]));

  // Validate every requested product exists and is purchasable
  for (const item of input.items) {
    const p = prodById.get(item.productId);
    if (!p) return { ok: false, error: "One or more products are unavailable." };
    if (p.status !== "ACTIVE") return { ok: false, error: `"${p.name}" is not available for purchase.` };
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) return { ok: false, error: "Invalid quantity." };
  }

  // Build trusted line items (price/name from DB, never from client)
  const lineItems = input.items.map((i) => {
    const p = prodById.get(i.productId)!;
    return { productId: p.id, name: p.name, quantity: i.quantity, unitPrice: p.sellingPrice, total: p.sellingPrice * i.quantity };
  });

  const subtotal = lineItems.reduce((s, i) => s + i.total, 0);

  // Resolve/create the customer first so per-customer coupon/credit limits apply.
  // A logged-in customer (authedCustomerId) always wins so credit + tracking bind
  // to their real account.
  let customer = input.authedCustomerId ? await prisma.customer.findUnique({ where: { id: input.authedCustomerId } }) : null;
  if (!customer && input.customer.email) customer = await prisma.customer.findUnique({ where: { email: input.customer.email } });
  if (!customer && input.customer.phone) customer = await prisma.customer.findFirst({ where: { phone: input.customer.phone } });
  if (!customer) customer = await prisma.customer.create({ data: { name: input.customer.name, email: input.customer.email || null, phone: input.customer.phone, address: input.customer.address, city: input.customer.city } });

  // --- Coupon (server-side authority: never trust a client-supplied discount) ---
  let discount = 0;
  let couponId: string | null = null;
  let couponCode: string | null = null;
  let freeShipping = false;
  if (input.couponCode && input.couponCode.trim()) {
    const cv = await validateCoupon(input.couponCode, subtotal, customer.id);
    if (!cv.ok) return { ok: false, error: cv.error || "Invalid promo code." };
    discount = cv.discount ?? 0;
    freeShipping = !!cv.freeShipping;
    couponId = cv.coupon!.id;
    couponCode = cv.coupon!.code;
  }

  const shipping = freeShipping ? 0 : 25000;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * 0.17);
  const total = taxable + tax + shipping;

  // --- Store credit (wallet) — applied server-side, capped at the order total ---
  let walletApplied = 0;
  if (input.useStoreCredit) {
    const walletBal = await prisma.customer.findUnique({ where: { id: customer.id }, select: { storeCredit: true } });
    walletApplied = Math.min(Number(walletBal?.storeCredit ?? 0), total);
  }
  const amountDue = total - walletApplied;

  // --- Buy on credit (admin-granted limit) ---
  // The remaining amountDue is added to the customer's outstanding creditBalance,
  // but only up to their admin-set creditLimit.
  const isCredit = input.paymentMethod === "CREDIT";
  if (isCredit) {
    const c = await prisma.customer.findUnique({ where: { id: customer.id }, select: { creditLimit: true, creditBalance: true } });
    const limit = Number(c?.creditLimit ?? 0);
    const outstanding = Number(c?.creditBalance ?? 0);
    if (limit <= 0) return { ok: false, error: "Buying on credit isn't enabled for your account. Please contact us to request a credit limit." };
    if (outstanding + amountDue > limit) {
      const available = Math.max(0, limit - outstanding);
      return { ok: false, error: `This order (${(amountDue / 100).toLocaleString()}) exceeds your available credit (Rs ${(available / 100).toLocaleString()}). Pay down your balance or reduce the order.` };
    }
  }

  // Manual-payment methods require a proof screenshot → order waits for admin
  // confirmation. COD/CREDIT/fully-wallet-covered don't need proof.
  const manualMethods = ["EASYPAISA", "JAZZCASH", "BANK"];
  const needsProofConfirmation = amountDue > 0 && manualMethods.includes(input.paymentMethod);

  // Stock oversell guard
  if (branch) {
    const levels = await prisma.stockLevel.findMany({ where: { productId: { in: ids }, branchId: branch.id } });
    const byProduct = new Map(levels.map((l) => [l.productId, l.quantity]));
    // aggregate requested qty per product (handle duplicate lines)
    const requested = new Map<string, number>();
    for (const it of lineItems) requested.set(it.productId, (requested.get(it.productId) ?? 0) + it.quantity);
    for (const [pid, qty] of requested) {
      const available = byProduct.get(pid) ?? 0;
      if (available < qty) {
        return { ok: false, error: `Insufficient stock for "${prodById.get(pid)?.name}". Only ${available} available.` };
      }
    }
  }

  const count = await prisma.order.count();
  const order = await prisma.order.create({
    data: {
      orderNumber: `ORD-${1000 + count + 1}`, customerId: customer.id, branchId: branch?.id,
      channel: input.channel === "WHATSAPP" || input.channel === "AI" ? "ONLINE" : "ONLINE",
      // Manual-payment orders stay PENDING until the admin confirms the proof;
      // everything else follows the normal happy path from PENDING.
      status: "PENDING",
      // Payment status:
      //  - fully wallet-covered → PAID
      //  - CREDIT → CREDIT (added to outstanding balance)
      //  - manual (Easypaisa/JazzCash/Bank) with proof → AWAITING_CONFIRMATION
      //  - COD → UNPAID
      //  - else → PAID
      paymentStatus:
        amountDue <= 0 ? "PAID"
        : isCredit ? "CREDIT"
        : needsProofConfirmation ? "AWAITING_CONFIRMATION"
        : input.paymentMethod === "COD" ? "UNPAID"
        : "PAID",
      paymentMethod: amountDue <= 0 && walletApplied > 0 ? "STORE_CREDIT" : input.paymentMethod,
      paymentProof: input.paymentProof || null,
      paymentRef: input.paymentRef || null,
      subtotal, discount, tax, shipping, total,
      couponId, couponCode,
      shippingName: input.customer.name, shippingPhone: input.customer.phone, shippingAddress: input.customer.address, shippingCity: input.customer.city,
      trackingCode: `TRK${Math.floor(Math.random() * 900000 + 100000)}`,
      notes: input.channel === "WHATSAPP" ? "Placed via WhatsApp AI" : input.channel === "AI" ? "Placed via AI assistant" : null,
      deliveryInstructions: input.deliveryInstructions?.trim() || null,
      isGift: !!input.isGift,
      giftMessage: input.isGift ? (input.giftMessage?.trim() || null) : null,
      items: { create: lineItems.map((i) => ({ productId: i.productId, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.total })) },
    },
    include: { items: true },
  });

  // Record coupon redemption + bump usage (after the order exists).
  if (couponId) await redeemCoupon(couponId, discount, customer.id, order.id).catch(() => {});

  // Debit the wallet for the store credit that was applied.
  if (walletApplied > 0) await debitWallet(customer.id, walletApplied, "PURCHASE", `Order ${order.orderNumber}`, order.id).catch(() => {});

  // Buy-on-credit: add the amount due to the customer's outstanding balance.
  if (isCredit && amountDue > 0) {
    await prisma.customer.update({ where: { id: customer.id }, data: { creditBalance: { increment: amountDue } } });
  }

  await prisma.invoice.create({ data: { invoiceNumber: `INV-${order.orderNumber}`, type: "SALES", customerId: customer.id, orderId: order.id, subtotal, discount, tax, total, status: order.paymentStatus === "PAID" ? "PAID" : "ISSUED" } });

  const lastLedger = await prisma.customerLedger.findFirst({ where: { customerId: customer.id }, orderBy: { date: "desc" } });
  const balance = (lastLedger?.balance ?? 0) + (order.paymentStatus === "PAID" ? 0 : total);
  await prisma.customerLedger.create({ data: { customerId: customer.id, description: `Order ${order.orderNumber}`, debit: total, credit: order.paymentStatus === "PAID" ? total : 0, balance } });

  const points = Math.floor(total / 10000);
  await prisma.customer.update({ where: { id: customer.id }, data: { totalSpent: { increment: total }, loyaltyPoints: { increment: points } } });
  if (points > 0) await prisma.loyaltyTransaction.create({ data: { customerId: customer.id, points, type: "EARN", reason: `Order ${order.orderNumber}` } });
  await recalcMembership(customer.id);

  if (branch) await deductStock(lineItems.map((i) => ({ productId: i.productId, quantity: i.quantity })), branch.id, order.id);
  const cogs = await estimateCogs(lineItems.map((i) => ({ productId: i.productId, quantity: i.quantity })));
  await postSaleJournal(order.orderNumber, total, tax, cogs, order.paymentStatus === "PAID");

  await prisma.notification.create({ data: { type: "ORDER", title: "New order", body: `${order.orderNumber} via ${input.channel ?? "ONLINE"} — ${formatMoney(total)}.`, link: "/admin/orders" } });
  broadcast({ type: "ORDER", title: "New order received", body: `${order.orderNumber} — ${formatMoney(total)} (${input.channel ?? "ONLINE"})`, link: "/admin/orders" });

  // Customer notifications — rich itemized email + WhatsApp (best-effort, never blocks).
  notifyOrderPlaced(order, { name: input.customer.name, email: input.customer.email, phone: input.customer.phone }, { estimatedDelivery: estimatedDelivery() }).catch(() => {});

  // Referral reward: if this is the referred customer's first qualifying order,
  // reward both parties (idempotent — only fires once via the PENDING guard).
  qualifyReferral(customer.id, order.id).catch(() => {});

  return { ok: true, order };
}
