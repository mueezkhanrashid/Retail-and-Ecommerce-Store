import { prisma } from "@/lib/prisma";

/** Membership tier thresholds (by lifetime loyalty points). Mirrors the CRM page. */
export const TIERS = [
  { level: "PLATINUM", min: 3000 },
  { level: "GOLD", min: 1500 },
  { level: "SILVER", min: 500 },
  { level: "BRONZE", min: 0 },
] as const;

export function tierForPoints(points: number): string {
  return TIERS.find((t) => points >= t.min)!.level;
}

/**
 * Recompute a customer's membership tier from their current loyalty points and
 * persist it if it changed. Returns the (possibly new) level. Idempotent.
 */
export async function recalcMembership(customerId: string): Promise<string | null> {
  const c = await prisma.customer.findUnique({ where: { id: customerId }, select: { loyaltyPoints: true, membershipLevel: true, name: true } });
  if (!c) return null;
  const points = Math.max(0, c.loyaltyPoints);
  const level = tierForPoints(points);
  if (level !== c.membershipLevel) {
    await prisma.customer.update({ where: { id: customerId }, data: { membershipLevel: level } });
  }
  return level;
}
