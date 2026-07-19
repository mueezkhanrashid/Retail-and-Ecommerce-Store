import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
const schema = z.object({ productId: z.string(), fromBranchId: z.string(), toBranchId: z.string(), quantity: z.number().int().positive() });

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("inventory.transfer");
    if (error) return error;
    const { productId, fromBranchId, toBranchId, quantity } = schema.parse(await req.json());
    if (fromBranchId === toBranchId) return handleError(new Error("Source and destination must differ"));

    const from = await prisma.stockLevel.findUnique({ where: { productId_branchId: { productId, branchId: fromBranchId } } });
    if (!from || from.quantity < quantity) return handleError(new Error("Insufficient stock at source"));

    await prisma.$transaction([
      prisma.stockLevel.update({ where: { productId_branchId: { productId, branchId: fromBranchId } }, data: { quantity: { decrement: quantity } } }),
      prisma.stockLevel.upsert({ where: { productId_branchId: { productId, branchId: toBranchId } }, update: { quantity: { increment: quantity } }, create: { productId, branchId: toBranchId, quantity } }),
      prisma.stockMovement.create({ data: { productId, type: "TRANSFER", quantity: -quantity, reference: `to:${toBranchId}` } }),
      prisma.stockMovement.create({ data: { productId, type: "TRANSFER", quantity, reference: `from:${fromBranchId}` } }),
    ]);
    await prisma.auditLog.create({ data: { action: "INVENTORY_CHANGE", entity: "Product", entityId: productId, detail: `Transferred ${quantity} units` } });
    return ok({ transferred: true });
  } catch (e) { return handleError(e); }
}
