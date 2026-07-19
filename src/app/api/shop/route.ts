import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const category = searchParams.get("category") ?? "";
    const sort = searchParams.get("sort") ?? "";
    const orderBy: any = sort === "new" ? { createdAt: "desc" } : sort === "best" ? { soldCount: "desc" }
      : sort === "price_low" ? { sellingPrice: "asc" } : sort === "price_high" ? { sellingPrice: "desc" } : { isFeatured: "desc" };
    const products = await prisma.product.findMany({
      where: {
        status: "ACTIVE",
        ...(q ? { name: { contains: q } } : {}),
        ...(category ? { category: { slug: category } } : {}),
      },
      include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, category: { select: { name: true, slug: true } }, stock: { select: { quantity: true } } },
      orderBy, take: 60,
    });
    const categories = await prisma.category.findMany({ where: { parentId: { not: null } }, select: { name: true, slug: true, _count: { select: { products: true } } } });
    return ok({
      products: products.map((p) => {
        const stockLeft = p.stock.reduce((s, x) => s + x.quantity, 0);
        return {
          id: p.id, name: p.name, slug: p.slug, sellingPrice: p.sellingPrice, rating: p.rating, reviewCount: p.reviewCount,
          image: p.images[0]?.url ?? null, category: p.category?.name, isFeatured: p.isFeatured, soldCount: p.soldCount,
          inStock: stockLeft > 0, stockLeft, tags: p.tags,
        };
      }),
      categories,
    });
  } catch (e) { return handleError(e); }
}
