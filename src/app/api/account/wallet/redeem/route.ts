import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { redeemGiftCard } from "@/server/services/wallet";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().min(3).max(40) });

/** Redeem a gift card into the signed-in customer's wallet. */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;

    const rl = await rateLimitAsync(`giftcard:${clientIp(req)}`, 10, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);

    const { code } = schema.parse(await req.json());
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true } });
    if (!customer) return fail("Customer profile not found.", 404);

    const result = await redeemGiftCard(code, customer.id);
    if (!result.ok) return fail(result.error, 422);
    return ok({ credited: result.credited, balance: result.balance });
  } catch (e) { return handleError(e); }
}
