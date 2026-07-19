import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id } });
    if (!customer) return ok({ customer: null, orders: [] });
    const orders = await prisma.order.findMany({ where: { customerId: customer.id }, include: { items: true }, orderBy: { createdAt: "desc" } });
    return ok({ customer, orders });
  } catch (e) { return handleError(e); }
}
