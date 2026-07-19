import { prisma } from "@/lib/prisma";
import { broadcast } from "@/server/realtime";

/**
 * Deduct stock for a sale (POS or online). Updates StockLevel, logs movement,
 * increments soldCount, and creates a low-stock notification when crossing reorder level.
 */
export async function deductStock(
  items: { productId: string; quantity: number }[],
  branchId: string,
  reference: string,
  type: "SALE" | "OUT" = "SALE"
) {
  for (const item of items) {
    const level = await prisma.stockLevel.findUnique({
      where: { productId_branchId: { productId: item.productId, branchId } },
    });
    const current = level?.quantity ?? 0;
    const next = current - item.quantity;

    await prisma.stockLevel.upsert({
      where: { productId_branchId: { productId: item.productId, branchId } },
      update: { quantity: next },
      create: { productId: item.productId, branchId, quantity: next },
    });

    await prisma.stockMovement.create({
      data: { productId: item.productId, type, quantity: -item.quantity, reference },
    });
    await prisma.product.update({
      where: { id: item.productId },
      data: { soldCount: { increment: item.quantity } },
    });

    const product = await prisma.product.findUnique({ where: { id: item.productId } });
    if (product && next <= product.reorderLevel) {
      // Dedupe: skip if an unread low-stock alert for this product already exists in the last 24h
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const existing = await prisma.notification.findFirst({
        where: { type: "LOW_STOCK", read: false, createdAt: { gte: since }, body: { contains: product.name } },
      });
      if (!existing) {
        await prisma.notification.create({
          data: {
            type: "LOW_STOCK",
            title: "Low stock alert",
            body: `${product.name} dropped to ${next} units (reorder at ${product.reorderLevel}).`,
            link: "/admin/inventory",
          },
        });
        broadcast({ type: "LOW_STOCK", title: "Low stock alert", body: `${product.name} → ${next} left`, link: "/admin/inventory" });
      }
    }
  }
}

export async function addStock(productId: string, branchId: string, quantity: number, type: "IN" | "RETURN" | "RECEIVE", reference?: string) {
  await prisma.stockLevel.upsert({
    where: { productId_branchId: { productId, branchId } },
    update: { quantity: { increment: quantity } },
    create: { productId, branchId, quantity },
  });
  await prisma.stockMovement.create({ data: { productId, type, quantity, reference } });
  // Back-in-stock alerts (best-effort, only when quantity actually increased).
  if (quantity > 0) {
    import("./stock-notify").then((m) => m.processBackInStock(productId)).catch(() => {});
  }
}

export async function adjustStock(productId: string, branchId: string, newQuantity: number, note?: string) {
  const level = await prisma.stockLevel.findUnique({ where: { productId_branchId: { productId, branchId } } });
  const diff = newQuantity - (level?.quantity ?? 0);
  await prisma.stockLevel.upsert({
    where: { productId_branchId: { productId, branchId } },
    update: { quantity: newQuantity },
    create: { productId, branchId, quantity: newQuantity },
  });
  await prisma.stockMovement.create({ data: { productId, type: "ADJUST", quantity: diff, note } });
  // If this adjustment increased stock, fire back-in-stock alerts.
  if (diff > 0) {
    import("./stock-notify").then((m) => m.processBackInStock(productId)).catch(() => {});
  }
}

export async function getInventoryValuation() {
  const products = await prisma.product.findMany({
    include: { stock: { select: { quantity: true } } },
  });
  let costValue = 0;
  let retailValue = 0;
  let totalUnits = 0;
  for (const p of products) {
    const qty = p.stock.reduce((s, x) => s + x.quantity, 0);
    totalUnits += qty;
    costValue += qty * p.costPrice;
    retailValue += qty * p.sellingPrice;
  }
  return { costValue, retailValue, totalUnits, potentialProfit: retailValue - costValue };
}
