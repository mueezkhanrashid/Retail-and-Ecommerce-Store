import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("invoices.read");
    if (error) return error;
    const type = new URL(req.url).searchParams.get("type") ?? "";
    const invoices = await prisma.invoice.findMany({
      where: type ? { type } : {},
      include: {
        customer: { select: { name: true, phone: true, email: true, address: true } },
        order: { select: { orderNumber: true, items: { select: { name: true, quantity: true, unitPrice: true, total: true } } } },
        posSale: { select: { receiptNumber: true, items: { select: { name: true, quantity: true, unitPrice: true, total: true } } } },
      },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return ok(invoices);
  } catch (e) { return handleError(e); }
}
