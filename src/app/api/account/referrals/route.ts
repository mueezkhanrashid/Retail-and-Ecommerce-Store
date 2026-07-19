import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getReferralSummary } from "@/server/services/referrals";

export const dynamic = "force-dynamic";

/** Customer referral dashboard: their code, invited friends, earnings. */
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true } });
    if (!customer) return ok({ code: null, referrals: [], totalEarned: 0, pending: 0, rewarded: 0, rewardAmounts: { referee: 0, referrer: 0 } });
    const summary = await getReferralSummary(customer.id);
    return ok(summary);
  } catch (e) { return handleError(e); }
}
