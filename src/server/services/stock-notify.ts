import { prisma } from "@/lib/prisma";
import { sendEmail, backInStockEmail } from "./email";
import { sendWhatsApp } from "./whatsapp";

const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

/**
 * Notify everyone who subscribed to a product's back-in-stock alert, when that
 * product's total available stock crosses from 0 to >0. Idempotent: only sends
 * to subscribers with notified=false, then flags them.
 *
 * Call this after any stock increase (restock, PO receive, adjustment up).
 */
export async function processBackInStock(productId: string) {
  // Only fire when there is actually stock now.
  const stock = await prisma.stockLevel.aggregate({ where: { productId }, _sum: { quantity: true } });
  const available = Number(stock._sum.quantity ?? 0);
  if (available <= 0) return { notified: 0 };

  const subs = await prisma.stockNotification.findMany({ where: { productId, notified: false } });
  if (!subs.length) return { notified: 0 };

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { name: true, slug: true } });
  if (!product) return { notified: 0 };

  const url = `${SITE_URL}/shop/${product.slug}`;
  let sent = 0;
  for (const sub of subs) {
    try {
      if (sub.email) await sendEmail({ to: sub.email, subject: `${product.name} is back in stock!`, html: backInStockEmail(product.name, url) });
      if (sub.phone) await sendWhatsApp(sub.phone, `Good news! "${product.name}" is back in stock. Grab it here: ${url}`);
      sent++;
    } catch { /* best-effort per subscriber */ }
  }

  await prisma.stockNotification.updateMany({
    where: { productId, notified: false },
    data: { notified: true, notifiedAt: new Date() },
  });

  await prisma.notification.create({ data: { type: "INVENTORY", title: "Back-in-stock alerts sent", body: `${sent} customer(s) notified for ${product.name}`, link: "/admin/inventory" } });
  return { notified: sent };
}
