import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("suppliers.read");
    if (error) return error;
    const suppliers = await prisma.supplier.findMany({
      include: { _count: { select: { purchaseOrders: true } } },
      orderBy: { name: "asc" },
    });
    return ok(suppliers);
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  name: z.string().min(2), email: z.string().optional(), phone: z.string().optional(),
  address: z.string().optional(), contactName: z.string().optional(), products: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("suppliers.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const supplier = await prisma.supplier.create({ data: input });
    return ok(supplier, { status: 201 });
  } catch (e) { return handleError(e); }
}
