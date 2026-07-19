import { prisma } from "@/lib/prisma";

export interface BundleItemInput {
  productId: string;
  quantity: number;
}

/** Compute pricing for a bundle: sum of item list prices vs the bundle price. */
export function computeBundlePricing(
  price: number,
  items: { quantity: number; product: { sellingPrice: number } }[],
) {
  const listTotal = items.reduce((s, it) => s + it.product.sellingPrice * it.quantity, 0);
  // price === 0 means "auto" (no discount, sell at list total)
  const bundlePrice = price > 0 ? price : listTotal;
  const savings = Math.max(0, listTotal - bundlePrice);
  const savingsPct = listTotal > 0 ? Math.round((savings / listTotal) * 100) : 0;
  return { listTotal, bundlePrice, savings, savingsPct };
}

/**
 * "Frequently bought together" — products most commonly purchased in the SAME
 * orders as the given product (real co-purchase signal from OrderItem history).
 * Falls back gracefully to same-category best-sellers when there is no history.
 */
export async function getFrequentlyBoughtTogether(productId: string, limit = 3) {
  // Orders that contain this product
  const orderRows = await prisma.orderItem.findMany({
    where: { productId },
    select: { orderId: true },
    take: 500,
  });
  const orderIds = [...new Set(orderRows.map((r) => r.orderId))];

  const counts = new Map<string, number>();
  if (orderIds.length) {
    const coItems = await prisma.orderItem.findMany({
      where: { orderId: { in: orderIds }, productId: { not: productId } },
      select: { productId: true },
      take: 2000,
    });
    for (const it of coItems) counts.set(it.productId, (counts.get(it.productId) ?? 0) + 1);
  }

  let ids = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, limit);

  // Fallback: same-category best sellers
  if (ids.length < limit) {
    const base = await prisma.product.findUnique({ where: { id: productId }, select: { categoryId: true } });
    const fill = await prisma.product.findMany({
      where: {
        id: { notIn: [productId, ...ids] },
        status: "ACTIVE",
        ...(base?.categoryId ? { categoryId: base.categoryId } : {}),
      },
      orderBy: { soldCount: "desc" },
      take: limit - ids.length,
      select: { id: true },
    });
    ids = [...ids, ...fill.map((f) => f.id)];
  }

  if (!ids.length) return [];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, status: "ACTIVE" },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
  });
  // Preserve ranking order
  const byId = new Map(products.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

/** "You may also like" — same category (or featured) excluding the product itself. */
export async function getRelatedProducts(productId: string, categoryId: string | null, limit = 4) {
  const related = await prisma.product.findMany({
    where: {
      id: { not: productId },
      status: "ACTIVE",
      ...(categoryId ? { categoryId } : { isFeatured: true }),
    },
    orderBy: [{ soldCount: "desc" }, { rating: "desc" }],
    take: limit,
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
  });
  if (related.length >= limit) return related;
  // top-up with best sellers from any category
  const extra = await prisma.product.findMany({
    where: { id: { notIn: [productId, ...related.map((r) => r.id)] }, status: "ACTIVE" },
    orderBy: { soldCount: "desc" },
    take: limit - related.length,
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
  });
  return [...related, ...extra];
}
