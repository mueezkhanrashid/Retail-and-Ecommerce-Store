import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("accounting.read");
    if (error) return error;
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") ?? "customer";
    const id = searchParams.get("id");

    if (type === "supplier") {
      const suppliers = await prisma.supplier.findMany({ select: { id: true, name: true, balance: true } });
      const entries = id ? await prisma.supplierLedger.findMany({ where: { supplierId: id }, orderBy: { date: "desc" } }) : [];
      return ok({ parties: suppliers, entries });
    }
    const customers = await prisma.customer.findMany({ select: { id: true, name: true, totalSpent: true }, orderBy: { name: "asc" }, take: 100 });
    const entries = id ? await prisma.customerLedger.findMany({ where: { customerId: id }, orderBy: { date: "desc" } }) : [];
    return ok({ parties: customers, entries });
  } catch (e) { return handleError(e); }
}
