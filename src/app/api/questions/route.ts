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
  authorName: z.string().min(2).max(80),
  body: z.string().min(3).max(1000),
});

// Public: list published questions + answers for a product.
export async function GET(req: NextRequest) {
  try {
    const productId = new URL(req.url).searchParams.get("productId");
    if (!productId) return fail("productId required", 400);
    const questions = await prisma.question.findMany({
      where: { productId, status: "PUBLISHED" },
      include: { answers: { orderBy: [{ isStaff: "desc" }, { createdAt: "asc" }] } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return ok(questions);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`question:${clientIp(req)}`, 5, 60_000);
    if (!rl.ok) return fail(`Too many questions. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());
    const product = await prisma.product.findUnique({ where: { id: input.productId }, select: { id: true } });
    if (!product) return fail("Product not found.", 404);

    let customerId: string | null = null;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      customerId = c?.id ?? null;
    }

    const question = await prisma.question.create({
      data: { productId: input.productId, customerId, authorName: input.authorName, body: input.body, status: "PUBLISHED" },
    });
    await prisma.notification.create({ data: { type: "ORDER", title: "New product question", body: input.body.slice(0, 80), link: "/admin/reviews" } });
    return ok(question, { status: 201 });
  } catch (e) { return handleError(e); }
}
