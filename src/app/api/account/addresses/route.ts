import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function resolveCustomer(userId: string) {
  return prisma.customer.findUnique({ where: { userId }, select: { id: true } });
}

/** List the logged-in customer's saved addresses (default first). */
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await resolveCustomer(session!.user.id);
    if (!customer) return ok([]);
    const addresses = await prisma.address.findMany({
      where: { customerId: customer.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return ok(addresses);
  } catch (e) { return handleError(e); }
}

const createSchema = z.object({
  label: z.string().max(40).optional(),
  name: z.string().min(2).max(120),
  phone: z.string().min(5).max(30),
  address: z.string().min(4).max(300),
  city: z.string().min(2).max(80),
  isDefault: z.boolean().optional(),
});

/** Add a new saved address. First address (or isDefault) becomes the default. */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    let customer = await resolveCustomer(session!.user.id);
    // Auto-create a customer profile if none exists yet (edge case).
    if (!customer) {
      const created = await prisma.customer.create({ data: { name: session!.user.name ?? "Customer", userId: session!.user.id } });
      customer = { id: created.id };
    }
    const input = createSchema.parse(await req.json());

    const count = await prisma.address.count({ where: { customerId: customer.id } });
    const makeDefault = input.isDefault || count === 0;
    if (makeDefault) {
      await prisma.address.updateMany({ where: { customerId: customer.id }, data: { isDefault: false } });
    }
    const address = await prisma.address.create({
      data: {
        customerId: customer.id,
        label: input.label || "Home",
        name: input.name, phone: input.phone, address: input.address, city: input.city,
        isDefault: makeDefault,
      },
    });
    return ok(address, { status: 201 });
  } catch (e) { return handleError(e); }
}
