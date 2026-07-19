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
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
});

/** Subscribe to a back-in-stock alert for a product. */
export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`stocknotify:${clientIp(req)}`, 10, 60_000);
    if (!rl.ok) return fail(`Too many requests. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());
    if (!input.email && !input.phone) return fail("Provide an email or phone number.", 422);

    const product = await prisma.product.findUnique({ where: { id: input.productId }, select: { id: true } });
    if (!product) return fail("Product not found.", 404);

    // Guard: don't subscribe if already in stock.
    const stock = await prisma.stockLevel.aggregate({ where: { productId: input.productId }, _sum: { quantity: true } });
    if (Number(stock._sum.quantity ?? 0) > 0) return fail("This product is already in stock.", 409);

    let customerId: string | null = null;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      customerId = c?.id ?? null;
    }

    // De-dupe: skip if an un-notified subscription already exists for this contact.
    const existing = await prisma.stockNotification.findFirst({
      where: {
        productId: input.productId,
        notified: false,
        OR: [
          ...(input.email ? [{ email: input.email }] : []),
          ...(input.phone ? [{ phone: input.phone }] : []),
          ...(customerId ? [{ customerId }] : []),
        ],
      },
    });
    if (existing) return ok({ subscribed: true, already: true });

    await prisma.stockNotification.create({
      data: { productId: input.productId, customerId, email: input.email || null, phone: input.phone || null },
    });
    return ok({ subscribed: true }, { status: 201 });
  } catch (e) { return handleError(e); }
}
