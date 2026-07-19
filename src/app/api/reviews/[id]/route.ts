import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function recomputeRating(productId: string) {
  const agg = await prisma.review.aggregate({ where: { productId, status: "PUBLISHED" }, _avg: { rating: true }, _count: true });
  await prisma.product.update({ where: { id: productId }, data: { rating: Number((agg._avg.rating ?? 0).toFixed(1)), reviewCount: agg._count } });
}

// Public: mark a review helpful (rate-limited, no auth needed).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const rl = await rateLimitAsync(`review-helpful:${clientIp(req)}`, 30, 60_000);
    if (!rl.ok) return fail("Slow down.", 429);
    const review = await prisma.review.update({ where: { id: params.id }, data: { helpfulCount: { increment: 1 } }, select: { helpfulCount: true } }).catch(() => null);
    if (!review) return fail("Review not found", 404);
    return ok({ helpfulCount: review.helpfulCount });
  } catch (e) { return handleError(e); }
}

// Admin: moderate (publish / reject).
const modSchema = z.object({ status: z.enum(["PUBLISHED", "PENDING", "REJECTED"]) });
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("reviews.moderate");
    if (error) return error;
    const { status } = modSchema.parse(await req.json());
    const review = await prisma.review.findUnique({ where: { id: params.id } });
    if (!review) return fail("Review not found", 404);
    await prisma.review.update({ where: { id: params.id }, data: { status } });
    await recomputeRating(review.productId);
    await prisma.auditLog.create({ data: { action: "REVIEW_MODERATE", entity: "Review", entityId: params.id, detail: status } });
    return ok({ status });
  } catch (e) { return handleError(e); }
}

// Admin: delete a review.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("reviews.moderate");
    if (error) return error;
    const review = await prisma.review.findUnique({ where: { id: params.id } });
    if (!review) return fail("Review not found", 404);
    await prisma.review.delete({ where: { id: params.id } });
    await recomputeRating(review.productId);
    await prisma.auditLog.create({ data: { action: "REVIEW_DELETE", entity: "Review", entityId: params.id, detail: review.authorName } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
