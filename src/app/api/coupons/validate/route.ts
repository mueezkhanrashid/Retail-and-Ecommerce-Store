import { NextRequest } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { validateCoupon } from "@/server/services/coupons";

export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().min(1).max(40),
  subtotal: z.number().int().min(0),
});

/**
 * Public endpoint used by the cart/checkout to preview a promo code's discount.
 * Read-only (no redemption). If the shopper is a signed-in customer, the
 * per-customer usage limit is enforced too.
 */
export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`coupon:${clientIp(req)}`, 20, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());

    // Resolve the customer (if logged in) so per-customer limits apply.
    let customerId: string | null = null;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      customerId = c?.id ?? null;
    }

    const result = await validateCoupon(input.code, input.subtotal, customerId);
    if (!result.ok) return fail(result.error || "Invalid promo code.", 422);

    return ok({
      code: result.coupon!.code,
      type: result.coupon!.type,
      value: result.coupon!.value,
      description: result.coupon!.description,
      discount: result.discount ?? 0,
      freeShipping: !!result.freeShipping,
    });
  } catch (e) { return handleError(e); }
}
