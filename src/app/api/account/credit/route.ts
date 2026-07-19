import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { submitCreditPayment } from "@/server/services/credit";

export const dynamic = "force-dynamic";

/** The logged-in customer's own credit standing + installment history. */
export async function GET() {
  try {
    const { error, session } = await requireAuth(); // any authenticated user
    if (error) return error;
    const customer = await prisma.customer.findUnique({
      where: { userId: session!.user.id },
      select: {
        id: true, creditLimit: true, creditBalance: true,
        creditPayments: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    if (!customer) return ok({ enabled: false, limit: 0, balance: 0, available: 0, payments: [] });
    const limit = Number(customer.creditLimit);
    const balance = Number(customer.creditBalance);
    return ok({
      enabled: limit > 0,
      limit, balance, available: Math.max(0, limit - balance),
      payments: customer.creditPayments,
    });
  } catch (e) { return handleError(e); }
}

const submitSchema = z.object({
  amountRs: z.coerce.number().positive(),
  method: z.enum(["EASYPAISA", "JAZZCASH", "BANK"]),
  reference: z.string().max(120).optional(),
  proof: z.string().max(400).optional(),
});

/** Customer submits an installment toward their balance (PENDING → admin confirms). */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true, creditBalance: true } });
    if (!customer) return fail("No customer profile found.", 404);
    if (Number(customer.creditBalance) <= 0) return fail("You have no outstanding balance to pay.", 400);

    const input = submitSchema.parse(await req.json());
    const p = await submitCreditPayment({
      customerId: customer.id,
      amount: Math.round(input.amountRs * 100),
      method: input.method,
      reference: input.reference,
      proof: input.proof,
      source: "CUSTOMER",
    });
    return ok({ id: p.id }, { status: 201 });
  } catch (e) { return handleError(e); }
}
