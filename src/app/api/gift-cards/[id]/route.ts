import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({ status: z.enum(["ACTIVE", "DISABLED"]) });

/** Enable/disable a gift card (cannot un-redeem). */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("giftcards.update");
    if (error) return error;
    const { status } = schema.parse(await req.json());
    const card = await prisma.giftCard.findUnique({ where: { id: params.id } });
    if (!card) return fail("Gift card not found", 404);
    if (card.status === "REDEEMED") return fail("A fully-redeemed gift card cannot be changed.", 409);
    await prisma.giftCard.update({ where: { id: params.id }, data: { status } });
    await prisma.auditLog.create({ data: { action: "GIFTCARD_UPDATE", entity: "GiftCard", entityId: params.id, detail: status } });
    return ok({ status });
  } catch (e) { return handleError(e); }
}
