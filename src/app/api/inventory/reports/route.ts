import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("inventory.read");
    if (error) return error;
    const products = await prisma.product.findMany({
      where: { status: "ACTIVE" },
      include: { stock: { select: { quantity: true } } },
    });
    const enriched = products.map((p) => ({
      id: p.id, name: p.name, sku: p.sku, soldCount: p.soldCount,
      qty: p.stock.reduce((s, x) => s + x.quantity, 0),
      value: p.stock.reduce((s, x) => s + x.quantity, 0) * p.costPrice,
    }));
    const fast = [...enriched].sort((a, b) => b.soldCount - a.soldCount).slice(0, 8);
    const slow = [...enriched].filter((p) => p.soldCount > 0).sort((a, b) => a.soldCount - b.soldCount).slice(0, 8);
    const dead = enriched.filter((p) => p.soldCount === 0);
    return ok({ fast, slow, dead });
  } catch (e) { return handleError(e); }
}
