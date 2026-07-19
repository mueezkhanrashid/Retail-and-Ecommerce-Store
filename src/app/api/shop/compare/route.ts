import { NextRequest } from "next/server";
import { ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Public: fetch spec data for a set of products to compare side-by-side.
 * Usage: /api/shop/compare?ids=a,b,c  (max 4). Order preserved to match the UI.
 */
export async function GET(req: NextRequest) {
  try {
    const ids = (new URL(req.url).searchParams.get("ids") || "")
      .split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
    if (!ids.length) return ok([]);

    const products = await prisma.product.findMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        category: { select: { name: true } },
        brand: { select: { name: true } },
        stock: { select: { quantity: true } },
      },
    });

    const byId = new Map(products.map((p) => [p.id, p]));
    // Preserve the client's ordering.
    const rows = ids.map((id) => byId.get(id)).filter(Boolean).map((p) => {
      const pr = p!;
      const stockLeft = pr.stock.reduce((s, x) => s + x.quantity, 0);
      return {
        id: pr.id, name: pr.name, slug: pr.slug,
        image: pr.images[0]?.url ?? null,
        sellingPrice: pr.sellingPrice,
        category: pr.category?.name ?? null,
        brand: pr.brand?.name ?? null,
        rating: pr.rating, reviewCount: pr.reviewCount,
        weight: pr.weight, dimensions: pr.dimensions,
        tags: pr.tags,
        inStock: stockLeft > 0, stockLeft,
      };
    });
    return ok(rows);
  } catch (e) { return handleError(e); }
}
