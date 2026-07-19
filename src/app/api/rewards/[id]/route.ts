import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(400).optional().or(z.literal("")),
  pointsCost: z.number().int().min(1).optional(),
  type: z.enum(["STORE_CREDIT", "DISCOUNT_PERCENT", "FREE_SHIPPING"]).optional(),
  value: z.number().int().min(0).optional(),
  minTier: z.enum(["BRONZE", "SILVER", "GOLD", "PLATINUM"]).optional(),
  isActive: z.boolean().optional(),
}).strict();

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("rewards.update");
    if (error) return error;
    const input = schema.parse(await req.json());
    const existing = await prisma.reward.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Reward not found", 404);
    const data: any = {};
    for (const k of ["name", "pointsCost", "type", "value", "minTier", "isActive"] as const) if (input[k] !== undefined) data[k] = input[k];
    if (input.description !== undefined) data.description = input.description || null;
    const reward = await prisma.reward.update({ where: { id: params.id }, data });
    await prisma.auditLog.create({ data: { action: "REWARD_UPDATE", entity: "Reward", entityId: reward.id, detail: reward.name } });
    return ok(reward);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("rewards.delete");
    if (error) return error;
    const existing = await prisma.reward.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Reward not found", 404);
    await prisma.reward.delete({ where: { id: params.id } });
    await prisma.auditLog.create({ data: { action: "REWARD_DELETE", entity: "Reward", entityId: params.id, detail: existing.name } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
