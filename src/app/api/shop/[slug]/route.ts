import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { getFrequentlyBoughtTogether, getRelatedProducts, computeBundlePricing } from "@/server/services/bundles";

export const dynamic = "force-dynamic";

function toCard(r: any) {
  return {
    id: r.id, name: r.name, slug: r.slug, sellingPrice: r.sellingPrice,
    image: r.images?.[0]?.url ?? null, rating: r.rating, category: r.category?.name,
  };
}

export async function GET(_req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const p = await prisma.product.findUnique({
      where: { slug: params.slug },
      include: { images: true, category: true, brand: true, stock: true, reviews: { where: { status: "PUBLISHED" }, include: { images: { orderBy: { sortOrder: "asc" } } }, orderBy: [{ isVerified: "desc" }, { createdAt: "desc" }], take: 10 } },
    });
    if (!p) return fail("Not found", 404);

    const [fbt, related, bundleRows] = await Promise.all([
      getFrequentlyBoughtTogether(p.id, 3),
      getRelatedProducts(p.id, p.categoryId, 4),
      prisma.bundle.findMany({
        where: { status: "ACTIVE", items: { some: { productId: p.id } } },
        include: { items: { include: { product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } } } },
        take: 3,
      }),
    ]);

    const bundles = bundleRows.map((b) => {
      const pricing = computeBundlePricing(b.price, b.items);
      return {
        id: b.id, name: b.name, slug: b.slug, description: b.description, imageUrl: b.imageUrl,
        ...pricing,
        items: b.items.map((it) => ({
          productId: it.productId, quantity: it.quantity, name: it.product.name, slug: it.product.slug,
          sellingPrice: it.product.sellingPrice, image: it.product.images[0]?.url ?? null,
        })),
      };
    });

    return ok({
      product: { ...p, inStock: p.stock.reduce((s, x) => s + x.quantity, 0) },
      related: related.map(toCard),
      frequentlyBoughtTogether: fbt.map(toCard),
      bundles,
    });
  } catch (e) { return handleError(e); }
}
