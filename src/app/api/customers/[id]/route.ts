import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("customers.read");
    if (error) return error;
    const customer = await prisma.customer.findUnique({
      where: { id: params.id },
      include: {
        orders: { include: { items: true }, orderBy: { createdAt: "desc" }, take: 20 },
        posSales: { orderBy: { createdAt: "desc" }, take: 20 },
        ledger: { orderBy: { date: "desc" }, take: 30 },
        loyaltyTxns: { orderBy: { createdAt: "desc" }, take: 20 },
        notes: { orderBy: { createdAt: "desc" } },
        creditPayments: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    if (!customer) return fail("Not found", 404);
    return ok(customer);
  } catch (e) { return handleError(e); }
}

const noteSchema = z.object({ body: z.string().min(1), points: z.number().int().optional(), pointsReason: z.string().optional() });

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error, session } = await requireAuth("crm.update");
    if (error) return error;
    const input = noteSchema.parse(await req.json());

    if (input.points) {
      // Manual loyalty points adjustment (earn/redeem)
      await prisma.customer.update({ where: { id: params.id }, data: { loyaltyPoints: { increment: input.points } } });
      await prisma.loyaltyTransaction.create({ data: { customerId: params.id, points: input.points, type: input.points > 0 ? "EARN" : "REDEEM", reason: input.pointsReason || "Manual adjustment" } });
    }
    const note = await prisma.customerNote.create({ data: { customerId: params.id, body: input.body, author: session!.user.name ?? "Staff" } });
    return ok(note, { status: 201 });
  } catch (e) { return handleError(e); }
}

const updateSchema = z.object({
  name: z.string().optional(), email: z.string().optional().nullable(), phone: z.string().optional(),
  address: z.string().optional(), city: z.string().optional(), segment: z.string().optional(), membershipLevel: z.string().optional(),
  // Credit limit in RUPEES from the admin UI → stored as paisa.
  creditLimitRs: z.coerce.number().nonnegative().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("customers.update");
    if (error) return error;
    const { creditLimitRs, ...data } = updateSchema.parse(await req.json());
    const customer = await prisma.customer.update({
      where: { id: params.id },
      data: {
        ...data,
        email: data.email || null,
        ...(creditLimitRs !== undefined ? { creditLimit: Math.round(creditLimitRs * 100) } : {}),
      },
    });
    return ok(customer);
  } catch (e) { return handleError(e); }
}
