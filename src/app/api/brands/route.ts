import { prisma } from "@/lib/prisma";
import { ok, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Public list of companies (brands) that have active products, for the
 * storefront "Shop by brand / Company stores" directory.
 */
export async function GET() {
  try {
    const brands = await prisma.brand.findMany({
      orderBy: { name: "asc" },
      include: {
        products: {
          where: { status: "ACTIVE" },
          select: { id: true, soldCount: true, images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } } },
        },
      },
    });

    const data = brands
      .map((b) => {
        const products = b.products;
        const productCount = products.length;
        const totalSold = products.reduce((s, p) => s + p.soldCount, 0);
        // A representative image = the best-selling product's image.
        const topImage = [...products].sort((a, b) => b.soldCount - a.soldCount)[0]?.images[0]?.url ?? null;
        return { name: b.name, slug: b.slug, logo: b.logo, productCount, totalSold, image: topImage };
      })
      .filter((b) => b.productCount > 0);

    return ok(data);
  } catch (e) { return handleError(e); }
}
