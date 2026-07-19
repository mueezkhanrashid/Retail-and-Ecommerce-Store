import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getCustomerInsights } from "@/server/services/customer-insights";

export const dynamic = "force-dynamic";

/** The logged-in customer's personal "wrapped" insights. ?year=YYYY (optional). */
export async function GET(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true } });
    if (!customer) return ok(null);
    const yearParam = new URL(req.url).searchParams.get("year");
    const year = yearParam ? parseInt(yearParam, 10) : undefined;
    return ok(await getCustomerInsights(customer.id, year));
  } catch (e) { return handleError(e); }
}
