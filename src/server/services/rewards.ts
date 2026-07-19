import { prisma } from "@/lib/prisma";
import { creditWallet } from "./wallet";
import { TIERS, tierForPoints } from "./loyalty";

const TIER_RANK: Record<string, number> = { BRONZE: 0, SILVER: 1, GOLD: 2, PLATINUM: 3 };

/** Points thresholds for the next tier (used by the customer dashboard). */
export function tierProgress(points: number) {
  const current = tierForPoints(points);
  // TIERS is sorted high→low; find the next higher threshold above current points.
  const higher = [...TIERS].reverse().find((t) => t.min > points);
  const currentDef = TIERS.find((t) => t.level === current)!;
  return {
    current,
    currentMin: currentDef.min,
    next: higher?.level ?? null,
    nextMin: higher?.min ?? null,
    pointsToNext: higher ? Math.max(0, higher.min - points) : 0,
  };
}

/**
 * Redeem a reward for a customer, spending loyalty points. STORE_CREDIT rewards
 * top up the wallet; DISCOUNT_PERCENT / FREE_SHIPPING mint a personal single-use
 * coupon. Fully transactional-ish with guards for balance & tier eligibility.
 */
export async function redeemReward(rewardId: string, customerId: string) {
  const [reward, customer] = await Promise.all([
    prisma.reward.findUnique({ where: { id: rewardId } }),
    prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, loyaltyPoints: true, membershipLevel: true } }),
  ]);
  if (!reward || !reward.isActive) return { ok: false as const, error: "Reward not available." };
  if (!customer) return { ok: false as const, error: "Customer not found." };
  if (customer.loyaltyPoints < reward.pointsCost) return { ok: false as const, error: "Not enough loyalty points." };

  // Tier gate — use the tier derived from points (authoritative), not the stored field.
  const tier = tierForPoints(customer.loyaltyPoints);
  if ((TIER_RANK[tier] ?? 0) < (TIER_RANK[reward.minTier] ?? 0)) {
    return { ok: false as const, error: `This reward requires ${reward.minTier} tier or higher.` };
  }

  // Spend the points first.
  await prisma.customer.update({ where: { id: customerId }, data: { loyaltyPoints: { decrement: reward.pointsCost } } });
  await prisma.loyaltyTransaction.create({ data: { customerId, points: -reward.pointsCost, type: "REDEEM", reason: `Reward: ${reward.name}` } });

  let couponCode: string | null = null;

  if (reward.type === "STORE_CREDIT") {
    await creditWallet(customerId, reward.value, "REWARD" as any, `Reward: ${reward.name}`);
  } else {
    // Mint a personal single-use coupon.
    couponCode = `RWD-${Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;
    await prisma.coupon.create({
      data: {
        code: couponCode,
        description: `Loyalty reward: ${reward.name}`,
        type: reward.type === "FREE_SHIPPING" ? "FREE_SHIPPING" : "PERCENT",
        value: reward.type === "FREE_SHIPPING" ? 0 : reward.value,
        usageLimit: 1,
        perCustomerLimit: 1,
        isActive: true,
        expiresAt: new Date(Date.now() + 90 * 86400000),
      },
    });
  }

  const redemption = await prisma.rewardRedemption.create({
    data: { rewardId, customerId, pointsSpent: reward.pointsCost, couponCode },
  });

  return { ok: true as const, redemption, couponCode, rewardType: reward.type };
}
