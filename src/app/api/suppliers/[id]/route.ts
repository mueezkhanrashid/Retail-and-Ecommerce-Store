import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("suppliers.read");
    if (error) return error;
    const supplier = await prisma.supplier.findUnique({
      where: { id: params.id },
      include: {
        ledger: { orderBy: { date: "desc" }, take: 50 },
        purchaseOrders: { orderBy: { createdAt: "desc" }, take: 30, include: { items: { include: { product: { select: { id: true, name: true, sku: true } } } } } },
        returns: { orderBy: { createdAt: "desc" }, take: 30, include: { items: { include: { product: { select: { name: true, sku: true } } } } } },
      },
    });
    if (!supplier) return fail("Not found", 404);
    return ok(supplier);
  } catch (e) { return handleError(e); }
}

const schema = z.object({ name: z.string().optional(), email: z.string().optional(), phone: z.string().optional(), address: z.string().optional(), contactName: z.string().optional(), products: z.string().optional() });

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("suppliers.update");
    if (error) return error;
    const data = schema.parse(await req.json());
    const supplier = await prisma.supplier.update({ where: { id: params.id }, data });
    return ok(supplier);
  } catch (e) { return handleError(e); }
}
