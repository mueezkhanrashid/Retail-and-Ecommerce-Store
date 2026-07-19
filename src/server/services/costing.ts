import { prisma } from "@/lib/prisma";

// The app uses an extended Prisma client (money client-extension), so we accept
// either the extended client or a transaction client here. Using a permissive
// type keeps these internal costing helpers compatible with both.
type Db = typeof prisma | any;

/**
 * FIFO inventory costing.
 *
 * Every goods receipt creates one InventoryLayer per product carrying its
 * *landed* unit cost (PO cost + allocated freight/duty) and the quantity
 * remaining. Sales consume the oldest layers first (FIFO) so COGS reflects the
 * true cost of the units actually sold. A product's `avgCost` is kept as the
 * weighted-average of its remaining layers for reporting.
 */

/** Create a FIFO layer for received goods and refresh the product's avgCost. */
export async function addLayer(
  db: Db,
  opts: { productId: string; grnId?: string | null; unitCost: number; quantity: number; source?: string }
) {
  if (opts.quantity <= 0) return null;
  const layer = await db.inventoryLayer.create({
    data: {
      productId: opts.productId,
      grnId: opts.grnId ?? null,
      unitCost: opts.unitCost,
      quantity: opts.quantity,
      remaining: opts.quantity,
      source: opts.source ?? "GRN",
    },
  });
  await refreshAvgCost(db, opts.productId);
  return layer;
}

/**
 * Consume `qty` units from the product's oldest FIFO layers and return the total
 * cost of the consumed units. When there aren't enough layered units (e.g. sales
 * of pre-FIFO opening stock), any shortfall is costed at the product's costPrice
 * fallback so COGS is never understated.
 */
export async function consumeFifo(db: Db, productId: string, qty: number): Promise<number> {
  if (qty <= 0) return 0;
  let remainingToConsume = qty;
  let cost = 0;

  const layers = await db.inventoryLayer.findMany({
    where: { productId, remaining: { gt: 0 } },
    orderBy: { createdAt: "asc" },
  });

  for (const layer of layers) {
    if (remainingToConsume <= 0) break;
    const take = Math.min(layer.remaining, remainingToConsume);
    cost += take * Number(layer.unitCost);
    remainingToConsume -= take;
    await db.inventoryLayer.update({ where: { id: layer.id }, data: { remaining: { decrement: take } } });
  }

  // Fallback for units not covered by any layer (opening stock without layers).
  if (remainingToConsume > 0) {
    const p = await db.product.findUnique({ where: { id: productId }, select: { avgCost: true, costPrice: true } });
    const fallback = Number(p?.avgCost) > 0 ? Number(p!.avgCost) : Number(p?.costPrice ?? 0);
    cost += remainingToConsume * fallback;
  }

  await refreshAvgCost(db, productId);
  return cost;
}

/**
 * Return `qty` units back into stock costing (supplier return). We reduce the
 * remaining quantity of the NEWEST layers first (the goods most likely being
 * sent back) and return the cost removed. If layers are exhausted we fall back
 * to avgCost/costPrice.
 */
export async function reverseLayers(db: Db, productId: string, qty: number): Promise<number> {
  if (qty <= 0) return 0;
  let toRemove = qty;
  let cost = 0;
  const layers = await db.inventoryLayer.findMany({
    where: { productId, remaining: { gt: 0 } },
    orderBy: { createdAt: "desc" },
  });
  for (const layer of layers) {
    if (toRemove <= 0) break;
    const take = Math.min(layer.remaining, toRemove);
    cost += take * Number(layer.unitCost);
    toRemove -= take;
    await db.inventoryLayer.update({ where: { id: layer.id }, data: { remaining: { decrement: take } } });
  }
  if (toRemove > 0) {
    const p = await db.product.findUnique({ where: { id: productId }, select: { avgCost: true, costPrice: true } });
    const fallback = Number(p?.avgCost) > 0 ? Number(p!.avgCost) : Number(p?.costPrice ?? 0);
    cost += toRemove * fallback;
  }
  await refreshAvgCost(db, productId);
  return cost;
}

/** Recompute a product's weighted-average landed cost from its remaining layers. */
export async function refreshAvgCost(db: Db, productId: string) {
  const layers = await db.inventoryLayer.findMany({
    where: { productId, remaining: { gt: 0 } },
    select: { remaining: true, unitCost: true },
  });
  const totalQty = layers.reduce((s: number, l: { remaining: number }) => s + l.remaining, 0);
  const totalVal = layers.reduce((s: number, l: { remaining: number; unitCost: number | bigint }) => s + l.remaining * Number(l.unitCost), 0);
  const avg = totalQty > 0 ? Math.round(totalVal / totalQty) : 0;
  // Only overwrite avgCost when we have layered stock; keep last known otherwise.
  if (totalQty > 0) {
    await db.product.update({ where: { id: productId }, data: { avgCost: avg } });
  }
  return avg;
}

/** On-hand FIFO value (sum of remaining × unitCost) for a product. */
export async function fifoOnHandValue(productId: string): Promise<{ quantity: number; value: number }> {
  const layers = await prisma.inventoryLayer.findMany({
    where: { productId, remaining: { gt: 0 } },
    select: { remaining: true, unitCost: true },
  });
  return {
    quantity: layers.reduce((s, l) => s + l.remaining, 0),
    value: layers.reduce((s, l) => s + l.remaining * Number(l.unitCost), 0),
  };
}
