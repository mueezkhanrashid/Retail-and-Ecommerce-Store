import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("invoices.read");
    if (error) return error;
    const invoice = await prisma.invoice.findUnique({
      where: { id: params.id },
      include: {
        customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
        order: { select: { orderNumber: true, items: { select: { name: true, quantity: true, unitPrice: true, total: true } } } },
        posSale: { select: { receiptNumber: true, items: { select: { name: true, quantity: true, unitPrice: true, total: true } } } },
      },
    });
    if (!invoice) return fail("Not found", 404);
    return ok(invoice);
  } catch (e) { return handleError(e); }
}
