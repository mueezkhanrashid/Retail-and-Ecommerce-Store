import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("inventory.read");
    if (error) return error;
    const batches = await prisma.batch.findMany({
      include: { product: { select: { name: true, sku: true } } },
      orderBy: [{ expiryDate: "asc" }],
    });
    const now = new Date();
    const soon = new Date(); soon.setDate(soon.getDate() + 30);
    return ok(batches.map((b) => ({
      id: b.id, batchNo: b.batchNo, quantity: b.quantity,
      product: b.product.name, sku: b.product.sku, productId: b.productId,
      expiryDate: b.expiryDate,
      status: !b.expiryDate ? "OK" : b.expiryDate < now ? "EXPIRED" : b.expiryDate < soon ? "EXPIRING" : "OK",
    })));
  } catch (e) { return handleError(e); }
}

const schema = z.object({ productId: z.string(), batchNo: z.string().min(1), quantity: z.number().int().min(0), expiryDate: z.string().optional().nullable() });

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("inventory.adjust");
    if (error) return error;
    const input = schema.parse(await req.json());
    const batch = await prisma.batch.create({
      data: { productId: input.productId, batchNo: input.batchNo, quantity: input.quantity, expiryDate: input.expiryDate ? new Date(input.expiryDate) : null },
    });
    await prisma.auditLog.create({ data: { action: "INVENTORY_CHANGE", entity: "Batch", entityId: batch.id, detail: `Batch ${input.batchNo} added` } });
    return ok(batch, { status: 201 });
  } catch (e) { return handleError(e); }
}
