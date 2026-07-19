import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/utils";
import { sendEmail, abandonedCartEmail } from "./email";

/**
 * Find carts that were abandoned (have an email, not converted to an order, not
 * already reminded, older than `olderThanHours`) and send a one-off reminder
 * email. Idempotent: each cart is reminded at most once (remindedAt is stamped).
 *
 * Trigger this from cron (see scripts) or the admin API on demand.
 */
export async function processAbandonedCarts(opts?: { olderThanHours?: number; maxAgeHours?: number; limit?: number }) {
  const olderThanHours = opts?.olderThanHours ?? 1;   // wait at least 1h after last activity
  const maxAgeHours = opts?.maxAgeHours ?? 72;        // don't nag carts older than 3 days
  const limit = opts?.limit ?? 100;

  const now = Date.now();
  const before = new Date(now - olderThanHours * 3_600_000);
  const after = new Date(now - maxAgeHours * 3_600_000);

  const carts = await prisma.cart.findMany({
    where: {
      email: { not: null },
      remindedAt: null,
      convertedAt: null,
      updatedAt: { lte: before, gte: after },
      items: { some: {} }, // non-empty
    },
    include: { items: { include: { product: { select: { name: true, sellingPrice: true } } } } },
    take: limit,
    orderBy: { updatedAt: "asc" },
  });

  let sent = 0;
  const results: { cartId: string; email: string; ok: boolean }[] = [];

  for (const cart of carts) {
    // Safety: skip if this email already has an order for the same items window
    // (best-effort — a customer may have completed under a different session).
    const hasRecentOrder = await prisma.order.findFirst({
      where: { customer: { email: cart.email! }, createdAt: { gte: cart.updatedAt } },
      select: { id: true },
    });
    if (hasRecentOrder) {
      await prisma.cart.update({ where: { id: cart.id }, data: { convertedAt: new Date() } });
      continue;
    }

    const items = cart.items.map((i) => ({
      name: i.product.name,
      quantity: i.quantity,
      lineTotal: formatMoney(Number(i.product.sellingPrice) * i.quantity),
    }));

    let ok = false;
    try {
      await sendEmail({
        to: cart.email!,
        subject: "You left items in your cart 🛒",
        html: abandonedCartEmail({ name: cart.name, items, total: formatMoney(Number(cart.total)) }),
      });
      ok = true;
      sent++;
    } catch {
      ok = false;
    }
    // Stamp remindedAt regardless so a broken email address isn't retried forever.
    await prisma.cart.update({ where: { id: cart.id }, data: { remindedAt: new Date() } });
    results.push({ cartId: cart.id, email: cart.email!, ok });
  }

  return { candidates: carts.length, sent, results };
}
