import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getInventoryValuation } from "@/server/services/inventory";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("inventory.read");
    if (error) return error;

    const products = await prisma.product.findMany({
      where: { status: "ACTIVE" },
      include: { stock: true, category: { select: { name: true } }, images: { take: 1 } },
      orderBy: { name: "asc" },
    });

    const rows = products.map((p) => {
      const qty = p.stock.reduce((s, x) => s + x.quantity, 0);
      const status = qty <= 0 ? "OUT" : qty <= p.reorderLevel ? "LOW" : "OK";
      return {
        id: p.id, name: p.name, sku: p.sku, barcode: p.barcode,
        category: p.category?.name ?? "—", quantity: qty,
        reorderLevel: p.reorderLevel, costPrice: p.costPrice, sellingPrice: p.sellingPrice,
        value: qty * p.costPrice, status,
        image: p.images[0]?.url ?? null,
      };
    });

    const valuation = await getInventoryValuation();
    return ok({ rows, valuation });
  } catch (e) {
    return handleError(e);
  }
}
