import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { processAbandonedCarts } from "@/server/services/abandoned-cart";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Send abandoned-cart reminder emails (admin-triggered).
 * GET → preview count of candidate carts. POST → actually send.
 */
export async function GET() {
  try {
    const { error } = await requireAuth("crm.read");
    if (error) return error;
    // Dry-run style: report how many would be reminded without sending.
    const { prisma } = await import("@/lib/prisma");
    const now = Date.now();
    const candidates = await prisma.cart.count({
      where: {
        email: { not: null }, remindedAt: null, convertedAt: null,
        updatedAt: { lte: new Date(now - 3_600_000), gte: new Date(now - 72 * 3_600_000) },
        items: { some: {} },
      },
    });
    return ok({ candidates });
  } catch (e) { return handleError(e); }
}

export async function POST(_req: NextRequest) {
  try {
    const { error } = await requireAuth("crm.create");
    if (error) return error;
    const result = await processAbandonedCarts();
    return ok(result);
  } catch (e) { return handleError(e); }
}
