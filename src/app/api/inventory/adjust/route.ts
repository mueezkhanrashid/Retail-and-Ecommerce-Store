import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { adjustStock } from "@/server/services/inventory";


export const dynamic = "force-dynamic";
const schema = z.object({
  productId: z.string(),
  branchId: z.string().optional(),
  newQuantity: z.number().int().min(0),
  note: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("inventory.adjust");
    if (error) return error;
    const input = schema.parse(await req.json());
    // Use the specified branch if valid; otherwise fall back to the first branch.
    let branchId = input.branchId;
    if (branchId) {
      const exists = await prisma.branch.findUnique({ where: { id: branchId }, select: { id: true } });
      if (!exists) return fail("Branch not found", 404);
    } else {
      const branch = await prisma.branch.findFirst();
      branchId = branch?.id;
    }
    if (!branchId) return fail("No branch available", 409);
    await adjustStock(input.productId, branchId, input.newQuantity, input.note);
    await prisma.auditLog.create({ data: { action: "INVENTORY_CHANGE", entity: "Product", entityId: input.productId, detail: `Adjusted to ${input.newQuantity}` } });
    return ok({ adjusted: true });
  } catch (e) {
    return handleError(e);
  }
}
