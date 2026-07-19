import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Admin overview of the referral program (read-only, under crm.read). */
export async function GET() {
  try {
    const { error } = await requireAuth("crm.read");
    if (error) return error;

    const referrals = await prisma.referral.findMany({
      include: {
        referrer: { select: { name: true, email: true } },
        referred: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    const rewarded = referrals.filter((r) => r.status === "REWARDED");
    const stats = {
      total: referrals.length,
      pending: referrals.filter((r) => r.status === "PENDING").length,
      rewarded: rewarded.length,
      totalCreditIssued: rewarded.reduce((s, r) => s + Number(r.refereeReward) + Number(r.referrerReward), 0),
    };
    return ok({ referrals, stats });
  } catch (e) { return handleError(e); }
}
