import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("customers.read");
    if (error) return error;
    const q = new URL(req.url).searchParams.get("q") ?? "";
    const customers = await prisma.customer.findMany({
      where: q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] } : {},
      include: { _count: { select: { orders: true, posSales: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return ok(customers);
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  segment: z.string().default("REGULAR"),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("customers.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    const customer = await prisma.customer.create({
      data: { ...input, email: input.email || null },
    });
    return ok(customer, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
