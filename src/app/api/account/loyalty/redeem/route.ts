import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { redeemReward } from "@/server/services/rewards";

export const dynamic = "force-dynamic";

const schema = z.object({ rewardId: z.string().min(1) });

/** Redeem a loyalty reward with points. */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;

    const rl = await rateLimitAsync(`reward:${clientIp(req)}`, 10, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);

    const { rewardId } = schema.parse(await req.json());
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true } });
    if (!customer) return fail("Customer profile not found.", 404);

    const result = await redeemReward(rewardId, customer.id);
    if (!result.ok) return fail(result.error, 422);
    return ok({ couponCode: result.couponCode, rewardType: result.rewardType });
  } catch (e) { return handleError(e); }
}
