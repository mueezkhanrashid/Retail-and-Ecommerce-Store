import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { createPurchaseOrder } from "@/server/services/purchasing";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("purchasing.read");
    if (error) return error;
    const pos = await prisma.purchaseOrder.findMany({
      include: { supplier: { select: { name: true } }, items: true },
      orderBy: { createdAt: "desc" },
    });
    return ok(pos);
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  supplierId: z.string(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive(), unitCost: z.number().int().nonnegative() })).min(1),
  expectedAt: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("purchasing.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const po = await createPurchaseOrder(input);
    return ok(po, { status: 201 });
  } catch (e) { return handleError(e); }
}
