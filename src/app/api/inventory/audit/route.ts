import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("inventory.audit");
    if (error) return error;
    const movements = await prisma.stockMovement.findMany({
      include: { product: { select: { name: true, sku: true } } },
      orderBy: { createdAt: "desc" }, take: 100,
    });
    return ok(movements);
  } catch (e) { return handleError(e); }
}

const schema = z.object({ counts: z.array(z.object({ productId: z.string(), countedQty: z.number().int().min(0) })) });

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("inventory.audit");
    if (error) return error;
    const { counts } = schema.parse(await req.json());
    const branch = await prisma.branch.findFirst();
    let adjusted = 0;
    for (const c of counts) {
      const level = await prisma.stockLevel.findUnique({ where: { productId_branchId: { productId: c.productId, branchId: branch!.id } } });
      const diff = c.countedQty - (level?.quantity ?? 0);
      if (diff !== 0) {
        await prisma.stockLevel.upsert({
          where: { productId_branchId: { productId: c.productId, branchId: branch!.id } },
          update: { quantity: c.countedQty }, create: { productId: c.productId, branchId: branch!.id, quantity: c.countedQty },
        });
        await prisma.stockMovement.create({ data: { productId: c.productId, type: "ADJUST", quantity: diff, note: "Inventory audit count" } });
        adjusted++;
      }
    }
    await prisma.auditLog.create({ data: { action: "INVENTORY_CHANGE", entity: "Inventory", detail: `Audit: ${adjusted} items reconciled` } });
    return ok({ adjusted });
  } catch (e) { return handleError(e); }
}
