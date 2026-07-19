import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** The logged-in customer's notification/communication preferences. */
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({
      where: { userId: session!.user.id },
      select: { notifyEmail: true, notifySms: true, notifyWhatsapp: true, marketingOptIn: true },
    });
    // Sensible defaults if no customer profile exists yet.
    return ok(customer ?? { notifyEmail: true, notifySms: true, notifyWhatsapp: true, marketingOptIn: false });
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  notifyEmail: z.boolean().optional(),
  notifySms: z.boolean().optional(),
  notifyWhatsapp: z.boolean().optional(),
  marketingOptIn: z.boolean().optional(),
});

/** Update the caller's notification preferences (only their own). */
export async function PATCH(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id }, select: { id: true } });
    if (!customer) return fail("No customer profile found.", 404);
    const data = schema.parse(await req.json());
    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data,
      select: { notifyEmail: true, notifySms: true, notifyWhatsapp: true, marketingOptIn: true },
    });
    return ok(updated);
  } catch (e) { return handleError(e); }
}
