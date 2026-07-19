import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { posCheckout } from "@/server/services/pos";


export const dynamic = "force-dynamic";
const schema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().nonnegative(),
    name: z.string(),
  })).min(1),
  customerId: z.string().optional().nullable(),
  discount: z.number().int().nonnegative().default(0),
  taxRate: z.number().nonnegative().default(17),
  paymentMethod: z.string(),
  amountPaid: z.number().int().nonnegative(),
});

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("pos.sell");
    if (error) return error;
    const input = schema.parse(await req.json());
    const branch = await prisma.branch.findFirst();
    if (!branch) return handleError(new Error("No branch configured"));

    const sale = await posCheckout({
      ...input,
      branchId: session!.user.branchId || branch.id,
      cashier: session!.user.name ?? "Cashier",
    });
    return ok(sale, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
