import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Admin moderation feed: reviews + questions across all products. */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("reviews.read");
    if (error) return error;
    const status = new URL(req.url).searchParams.get("status") || "";

    const [reviews, questions] = await Promise.all([
      prisma.review.findMany({
        where: status ? { status } : {},
        include: { images: { orderBy: { sortOrder: "asc" } }, product: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.question.findMany({
        where: status ? { status } : {},
        include: { answers: true, product: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    return ok({ reviews, questions });
  } catch (e) { return handleError(e); }
}
