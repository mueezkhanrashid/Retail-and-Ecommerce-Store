import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional().or(z.literal("")),
  pointsCost: z.number().int().min(1),
  type: z.enum(["STORE_CREDIT", "DISCOUNT_PERCENT", "FREE_SHIPPING"]).default("STORE_CREDIT"),
  value: z.number().int().min(0).default(0),
  minTier: z.enum(["BRONZE", "SILVER", "GOLD", "PLATINUM"]).default("BRONZE"),
  isActive: z.boolean().default(true),
}).strict();

export async function GET() {
  try {
    const { error } = await requireAuth("rewards.read");
    if (error) return error;
    const rewards = await prisma.reward.findMany({ include: { _count: { select: { redemptions: true } } }, orderBy: { pointsCost: "asc" } });
    return ok(rewards);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("rewards.create");
    if (error) return error;
    const input = schema.parse(await req.json());
    if (input.type === "DISCOUNT_PERCENT" && (input.value < 1 || input.value > 100)) return fail("Percent rewards must be 1–100.", 422);
    if (input.type === "STORE_CREDIT" && input.value <= 0) return fail("Store-credit rewards need an amount.", 422);
    const reward = await prisma.reward.create({
      data: { name: input.name, description: input.description || null, pointsCost: input.pointsCost, type: input.type, value: input.value, minTier: input.minTier, isActive: input.isActive },
    });
    await prisma.auditLog.create({ data: { action: "REWARD_CREATE", entity: "Reward", entityId: reward.id, detail: reward.name } });
    return ok(reward, { status: 201 });
  } catch (e) { return handleError(e); }
}
