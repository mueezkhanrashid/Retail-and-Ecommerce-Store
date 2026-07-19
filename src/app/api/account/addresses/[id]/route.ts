import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function ownAddress(userId: string, addressId: string) {
  const customer = await prisma.customer.findUnique({ where: { userId }, select: { id: true } });
  if (!customer) return null;
  const address = await prisma.address.findUnique({ where: { id: addressId } });
  if (!address || address.customerId !== customer.id) return null;
  return { customerId: customer.id, address };
}

const patchSchema = z.object({
  label: z.string().max(40).optional(),
  name: z.string().min(2).max(120).optional(),
  phone: z.string().min(5).max(30).optional(),
  address: z.string().min(4).max(300).optional(),
  city: z.string().min(2).max(80).optional(),
  isDefault: z.boolean().optional(),
});

/** Update an address or set it as the default (only the caller's own). */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const owned = await ownAddress(session!.user.id, params.id);
    if (!owned) return fail("Address not found", 404);

    const input = patchSchema.parse(await req.json());
    if (input.isDefault) {
      await prisma.address.updateMany({ where: { customerId: owned.customerId }, data: { isDefault: false } });
    }
    const updated = await prisma.address.update({ where: { id: params.id }, data: input });
    return ok(updated);
  } catch (e) { return handleError(e); }
}

/** Delete an address; if it was the default, promote the next one. */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const owned = await ownAddress(session!.user.id, params.id);
    if (!owned) return fail("Address not found", 404);

    await prisma.address.delete({ where: { id: params.id } });
    if (owned.address.isDefault) {
      const next = await prisma.address.findFirst({ where: { customerId: owned.customerId }, orderBy: { createdAt: "desc" } });
      if (next) await prisma.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
