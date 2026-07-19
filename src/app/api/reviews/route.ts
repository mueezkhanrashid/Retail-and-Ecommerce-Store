import { NextRequest } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  authorName: z.string().min(2).max(80),
  title: z.string().max(120).optional(),
  body: z.string().max(2000).optional(),
  images: z.array(z.string().max(500)).max(5).optional(),
});

async function recomputeRating(productId: string) {
  const agg = await prisma.review.aggregate({
    where: { productId, status: "PUBLISHED" },
    _avg: { rating: true },
    _count: true,
  });
  await prisma.product.update({
    where: { id: productId },
    data: { rating: Number((agg._avg.rating ?? 0).toFixed(1)), reviewCount: agg._count },
  });
}

/** Public list — published reviews for a product, newest first, with images. */
export async function GET(req: NextRequest) {
  try {
    const productId = new URL(req.url).searchParams.get("productId");
    if (!productId) return fail("productId required", 400);
    const reviews = await prisma.review.findMany({
      where: { productId, status: "PUBLISHED" },
      include: { images: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ isVerified: "desc" }, { createdAt: "desc" }],
      take: 50,
    });
    return ok(reviews);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`review:${clientIp(req)}`, 5, 60_000);
    if (!rl.ok) return fail(`Too many reviews submitted. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());

    const product = await prisma.product.findUnique({ where: { id: input.productId }, select: { id: true } });
    if (!product) return fail("Product not found.", 404);

    // Verified-purchase detection: if the reviewer is a signed-in customer who
    // has a delivered order containing this product, mark the review verified.
    let customerId: string | null = null;
    let isVerified = false;
    let orderId: string | null = null;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const customer = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      if (customer) {
        customerId = customer.id;
        const purchase = await prisma.order.findFirst({
          where: { customerId: customer.id, status: { in: ["DELIVERED", "SHIPPED"] }, items: { some: { productId: input.productId } } },
          select: { id: true },
          orderBy: { createdAt: "desc" },
        });
        if (purchase) { isVerified = true; orderId = purchase.id; }
      }
    }

    const review = await prisma.review.create({
      data: {
        productId: input.productId,
        customerId,
        orderId,
        authorName: input.authorName,
        rating: input.rating,
        title: input.title || null,
        body: input.body || null,
        isVerified,
        status: "PUBLISHED",
        images: input.images?.length
          ? { create: input.images.map((url, i) => ({ url, sortOrder: i })) }
          : undefined,
      },
      include: { images: true },
    });

    await recomputeRating(input.productId);
    return ok(review, { status: 201 });
  } catch (e) { return handleError(e); }
}
