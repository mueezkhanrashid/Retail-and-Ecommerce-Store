import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/utils";
import { sendWhatsApp, renderTemplate } from "./whatsapp";
import {
  sendEmail,
  orderPlacedEmail,
  orderShippedEmail,
  orderDeliveredEmail,
  orderCancelledEmail,
  paymentReceivedEmail,
  returnRequestedEmail,
  returnStatusEmail,
} from "./email";

/**
 * Centralized customer notifications for the order lifecycle.
 *
 * Every function fires email (if the customer has an email) AND WhatsApp (if a
 * phone is present), using DB-managed WhatsApp templates so staff can edit copy
 * without a redeploy. All sends are best-effort and never block/throw into the
 * caller (fire-and-forget) — a failed notification must never fail an order.
 */

const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

/** Send a WhatsApp using a DB template (falls back to a sensible default). */
async function waFromTemplate(key: string, phone: string | null | undefined, vars: Record<string, string>, fallback: string) {
  if (!phone) return;
  try {
    const tpl = await prisma.whatsAppTemplate.findUnique({ where: { key } });
    const body = tpl ? renderTemplate(tpl.body, vars) : renderTemplate(fallback, vars);
    await sendWhatsApp(phone, body);
  } catch {
    /* best-effort */
  }
}

async function email(to: string | null | undefined, subject: string, html: string) {
  if (!to) return;
  try {
    await sendEmail({ to, subject, html });
  } catch {
    /* best-effort */
  }
}

interface Recipient { name?: string | null; email?: string | null; phone?: string | null }

/** Order placed (online / AI / WhatsApp checkout). Rich itemized email. */
export async function notifyOrderPlaced(order: any, recipient: Recipient, opts?: { estimatedDelivery?: string }) {
  const name = recipient.name || "Customer";
  const items = (order.items ?? []).map((i: any) => ({
    name: i.name,
    quantity: i.quantity,
    lineTotal: formatMoney(i.total ?? i.unitPrice * i.quantity),
  }));
  await Promise.allSettled([
    email(
      recipient.email,
      `Order ${order.orderNumber} confirmed`,
      orderPlacedEmail({
        name,
        orderNumber: order.orderNumber,
        trackingCode: order.trackingCode,
        items,
        subtotal: formatMoney(order.subtotal ?? 0),
        discount: order.discount ? formatMoney(order.discount) : null,
        tax: formatMoney(order.tax ?? 0),
        shipping: order.shipping ? formatMoney(order.shipping) : "Free",
        total: formatMoney(order.total ?? 0),
        paymentMethod: order.paymentMethod,
        address: order.shippingAddress,
        city: order.shippingCity,
        estimatedDelivery: opts?.estimatedDelivery,
      })
    ),
    waFromTemplate(
      "ORDER_CONFIRMATION",
      recipient.phone,
      { name, order: order.orderNumber, total: formatMoney(order.total ?? 0), tracking: `${SITE_URL}/track?code=${order.trackingCode || order.orderNumber}` },
      "Hi {{name}}, your order {{order}} has been confirmed! Total: {{total}}. Track: {{tracking}}"
    ),
  ]);
}

/** Order shipped. */
export async function notifyOrderShipped(order: any, recipient: Recipient) {
  const name = recipient.name || "Customer";
  await Promise.allSettled([
    email(recipient.email, `Your order ${order.orderNumber} has shipped`, orderShippedEmail(name, order.orderNumber, order.trackingCode)),
    waFromTemplate(
      "ORDER_SHIPPED",
      recipient.phone,
      { name, order: order.orderNumber, tracking: `${SITE_URL}/track?code=${order.trackingCode || order.orderNumber}` },
      "Good news {{name}}! Order {{order}} has shipped. Track it: {{tracking}}"
    ),
  ]);
}

/** Order delivered. */
export async function notifyOrderDelivered(order: any, recipient: Recipient) {
  const name = recipient.name || "Customer";
  await Promise.allSettled([
    email(recipient.email, `Your order ${order.orderNumber} was delivered`, orderDeliveredEmail(name, order.orderNumber)),
    waFromTemplate("ORDER_DELIVERED", recipient.phone, { name, order: order.orderNumber }, "Hi {{name}}, your order {{order}} has been delivered. Enjoy! 🎉"),
  ]);
}

/** Order cancelled. */
export async function notifyOrderCancelled(order: any, recipient: Recipient) {
  const name = recipient.name || "Customer";
  await Promise.allSettled([
    email(recipient.email, `Your order ${order.orderNumber} was cancelled`, orderCancelledEmail(name, order.orderNumber)),
    waFromTemplate("ORDER_CANCELLED", recipient.phone, { name, order: order.orderNumber }, "Hi {{name}}, your order {{order}} has been cancelled. Any charge will be refunded."),
  ]);
}

/** Payment received / marked paid. */
export async function notifyPaymentReceived(order: any, recipient: Recipient) {
  const name = recipient.name || "Customer";
  await Promise.allSettled([
    email(recipient.email, `Payment received for ${order.orderNumber}`, paymentReceivedEmail(name, order.orderNumber, formatMoney(order.total ?? 0))),
    waFromTemplate("PAYMENT_CONFIRMATION", recipient.phone, { name, order: order.orderNumber, total: formatMoney(order.total ?? 0) }, "Hi {{name}}, we received your payment of {{total}} for order {{order}}. ✅"),
  ]);
}

/** Dispatch the right customer notification for an order status transition. */
export async function notifyOrderStatus(order: any, recipient: Recipient, status: string) {
  switch (status) {
    case "SHIPPED": return notifyOrderShipped(order, recipient);
    case "DELIVERED": return notifyOrderDelivered(order, recipient);
    case "CANCELLED": return notifyOrderCancelled(order, recipient);
    default: return; // PENDING/CONFIRMED/PROCESSING → no customer spam
  }
}

/** Return request received — confirm to the customer (email + WhatsApp). */
export async function notifyReturnRequested(
  d: { rmaNumber: string; orderNumber: string; resolution: string; items: { name: string; quantity: number }[] },
  recipient: Recipient,
) {
  const name = recipient.name || "Customer";
  await Promise.allSettled([
    email(recipient.email, `Return ${d.rmaNumber} received`, returnRequestedEmail({ name, ...d })),
    waFromTemplate(
      "RETURN_REQUESTED",
      recipient.phone,
      { name, rma: d.rmaNumber, order: d.orderNumber },
      "Hi {{name}}, we've received your return request {{rma}} for order {{order}}. We'll review it shortly.",
    ),
  ]);
}

/** Return status change (APPROVED / REJECTED / COMPLETED). */
export async function notifyReturnStatus(
  d: { rmaNumber: string; orderNumber: string; status: string; refund?: number | null },
  recipient: Recipient,
) {
  const name = recipient.name || "Customer";
  const refund = d.refund != null ? formatMoney(d.refund) : null;
  await Promise.allSettled([
    email(recipient.email, `Return ${d.rmaNumber} — ${d.status.toLowerCase()}`, returnStatusEmail({ name, ...d, refund })),
    waFromTemplate(
      "RETURN_STATUS",
      recipient.phone,
      { name, rma: d.rmaNumber, order: d.orderNumber, status: d.status },
      "Hi {{name}}, your return {{rma}} for order {{order}} is now {{status}}.",
    ),
  ]);
}
