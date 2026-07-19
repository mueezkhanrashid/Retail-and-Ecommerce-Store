import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth();
    if (error) return error;
    const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) return ok({ products: [], orders: [], customers: [] });

    const [products, orders, customers] = await Promise.all([
      prisma.product.findMany({ where: { OR: [{ name: { contains: q } }, { sku: { contains: q } }, { barcode: { contains: q } }] }, select: { id: true, name: true, sku: true }, take: 5 }),
      prisma.order.findMany({ where: { OR: [{ orderNumber: { contains: q } }, { trackingCode: { contains: q } }] }, select: { id: true, orderNumber: true, status: true }, take: 5 }),
      prisma.customer.findMany({ where: { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] }, select: { id: true, name: true, email: true }, take: 5 }),
    ]);
    return ok({ products, orders, customers });
  } catch (e) { return handleError(e); }
}
