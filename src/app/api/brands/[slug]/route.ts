import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Public brand ("company") storefront: brand info + all its active products,
 * with optional sort. Mirrors the /api/shop product shape so the storefront
 * ProductCard works unchanged.
 */
export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const sort = new URL(req.url).searchParams.get("sort") ?? "";
    const orderBy: any = sort === "new" ? { createdAt: "desc" } : sort === "best" ? { soldCount: "desc" }
      : sort === "price_low" ? { sellingPrice: "asc" } : sort === "price_high" ? { sellingPrice: "desc" } : { isFeatured: "desc" };

    const brand = await prisma.brand.findUnique({ where: { slug: params.slug } });
    if (!brand) return fail("Brand not found", 404);

    const products = await prisma.product.findMany({
      where: { brandId: brand.id, status: "ACTIVE" },
      include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, category: { select: { name: true, slug: true } }, stock: { select: { quantity: true } } },
      orderBy, take: 100,
    });

    const mapped = products.map((p) => ({
      id: p.id, name: p.name, slug: p.slug, sellingPrice: p.sellingPrice, rating: p.rating, reviewCount: p.reviewCount,
      image: p.images[0]?.url ?? null, category: p.category?.name, isFeatured: p.isFeatured, soldCount: p.soldCount,
      inStock: p.stock.reduce((s, x) => s + x.quantity, 0) > 0, tags: p.tags,
    }));

    // Category facets within this brand (for the sidebar).
    const catMap = new Map<string, { name: string; slug: string; count: number }>();
    for (const p of products) {
      if (p.category) {
        const e = catMap.get(p.category.slug) ?? { name: p.category.name, slug: p.category.slug, count: 0 };
        e.count++; catMap.set(p.category.slug, e);
      }
    }

    const totalSold = products.reduce((s, p) => s + p.soldCount, 0);
    const avgRating = products.length ? products.reduce((s, p) => s + p.rating, 0) / products.length : 0;

    return ok({
      brand: {
        name: brand.name, slug: brand.slug, logo: brand.logo,
        productCount: products.length, totalSold, avgRating: Number(avgRating.toFixed(1)),
        heroImage: [...mapped].sort((a, b) => b.soldCount - a.soldCount)[0]?.image ?? null,
      },
      products: mapped,
      categories: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
    });
  } catch (e) { return handleError(e); }
}
