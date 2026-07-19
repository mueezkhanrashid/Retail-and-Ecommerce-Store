import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { createSupplierReturn } from "@/server/services/purchasing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("purchasing.read");
    if (error) return error;
    const supplierId = new URL(req.url).searchParams.get("supplierId");
    const returns = await prisma.supplierReturn.findMany({
      where: supplierId ? { supplierId } : undefined,
      include: { supplier: { select: { name: true } }, items: { include: { product: { select: { name: true, sku: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return ok(returns);
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  supplierId: z.string().min(1),
  poId: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
});

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("purchasing.return");
    if (error) return error;
    const input = schema.parse(await req.json());
    const ret = await createSupplierReturn({
      supplierId: input.supplierId,
      poId: input.poId ?? null,
      reason: input.reason ?? null,
      createdByName: session?.user?.name ?? session?.user?.email ?? null,
      items: input.items,
    });
    return ok(ret, { status: 201 });
  } catch (e) { return handleError(e); }
}
