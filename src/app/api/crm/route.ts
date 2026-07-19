import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("crm.read");
    if (error) return error;
    const segments = await prisma.customer.groupBy({ by: ["segment"], _count: true, _sum: { totalSpent: true } });
    const tiers = await prisma.customer.groupBy({ by: ["membershipLevel"], _count: true });
    const topLoyalty = await prisma.customer.findMany({ orderBy: { loyaltyPoints: "desc" }, take: 8, select: { id: true, name: true, loyaltyPoints: true, membershipLevel: true, segment: true } });
    const campaigns = await prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
    return ok({
      segments: segments.map(s => ({ segment: s.segment, count: s._count, spent: s._sum.totalSpent ?? 0 })),
      tiers: tiers.map(t => ({ tier: t.membershipLevel, count: t._count })),
      topLoyalty, campaigns,
    });
  } catch (e) { return handleError(e); }
}
