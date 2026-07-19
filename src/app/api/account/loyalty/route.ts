import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { tierProgress } from "@/server/services/rewards";
import { tierForPoints } from "@/server/services/loyalty";

export const dynamic = "force-dynamic";

/** Customer loyalty dashboard: points, tier progress, history, available rewards. */
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({
      where: { userId: session!.user.id },
      select: { id: true, loyaltyPoints: true, membershipLevel: true, totalSpent: true, storeCredit: true },
    });
    if (!customer) return ok({ points: 0, tier: "BRONZE", progress: null, transactions: [], rewards: [], redemptions: [] });

    const [transactions, rewards, redemptions] = await Promise.all([
      prisma.loyaltyTransaction.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.reward.findMany({ where: { isActive: true }, orderBy: { pointsCost: "asc" } }),
      prisma.rewardRedemption.findMany({ where: { customerId: customer.id }, include: { reward: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

    const tier = tierForPoints(customer.loyaltyPoints);

    return ok({
      points: customer.loyaltyPoints,
      tier,
      storeCredit: customer.storeCredit,
      totalSpent: customer.totalSpent,
      progress: tierProgress(customer.loyaltyPoints),
      rewards,
      transactions,
      redemptions,
    });
  } catch (e) { return handleError(e); }
}
