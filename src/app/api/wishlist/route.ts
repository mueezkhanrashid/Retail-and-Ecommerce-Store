import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";

/** Server-synced wishlist keyed by a client session key (cookie-less, localStorage key). */

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const key = new URL(req.url).searchParams.get("key");
    if (!key) return ok({ items: [] });
    const items = await prisma.wishlistItem.findMany({
      where: { sessionKey: key },
      include: { product: { include: { images: { take: 1 } } } },
      orderBy: { createdAt: "desc" },
    });
    return ok({
      items: items.map((w) => ({
        id: w.id, productId: w.productId, name: w.product.name, slug: w.product.slug,
        sellingPrice: w.product.sellingPrice, image: w.product.images[0]?.url ?? null,
      })),
    });
  } catch (e) { return handleError(e); }
}

const schema = z.object({ key: z.string().min(4), productId: z.string() });

export async function POST(req: NextRequest) {
  try {
    const { key, productId } = schema.parse(await req.json());
    const existing = await prisma.wishlistItem.findUnique({ where: { sessionKey_productId: { sessionKey: key, productId } } });
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      return ok({ inWishlist: false });
    }
    // FK-safe: ignore requests for products that don't exist (avoids a 500).
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) return fail("Product not found.", 404);
    await prisma.wishlistItem.create({ data: { sessionKey: key, productId } });
    return ok({ inWishlist: true });
  } catch (e) { return handleError(e); }
}
