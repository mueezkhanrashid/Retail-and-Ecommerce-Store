import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Customer wallet balance + transaction history. */
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true, storeCredit: true } });
    if (!customer) return ok({ balance: 0, transactions: [] });
    const transactions = await prisma.walletTransaction.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return ok({ balance: customer.storeCredit, transactions });
  } catch (e) { return handleError(e); }
}
