import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  description: z.string().max(300).optional().or(z.literal("")),
  type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]).optional(),
  value: z.number().int().min(0).optional(),
  minSubtotal: z.number().int().min(0).optional(),
  maxDiscount: z.number().int().min(0).optional(),
  usageLimit: z.number().int().min(0).optional(),
  perCustomerLimit: z.number().int().min(0).optional(),
  startsAt: z.string().datetime().optional().nullable().or(z.literal("")),
  expiresAt: z.string().datetime().optional().nullable().or(z.literal("")),
  isActive: z.boolean().optional(),
}).strict();

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("coupons.update");
    if (error) return error;
    const input = updateSchema.parse(await req.json());

    const existing = await prisma.coupon.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Coupon not found", 404);

    const data: any = {};
    for (const k of ["description", "type", "value", "minSubtotal", "maxDiscount", "usageLimit", "perCustomerLimit", "isActive"] as const) {
      if (input[k] !== undefined) data[k] = k === "description" ? (input[k] || null) : input[k];
    }
    if (input.startsAt !== undefined) data.startsAt = input.startsAt ? new Date(input.startsAt) : null;
    if (input.expiresAt !== undefined) data.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

    const coupon = await prisma.coupon.update({ where: { id: params.id }, data });
    await prisma.auditLog.create({ data: { action: "COUPON_UPDATE", entity: "Coupon", entityId: coupon.id, detail: coupon.code } });
    return ok(coupon);
  } catch (e) { return handleError(e); }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("coupons.delete");
    if (error) return error;
    const existing = await prisma.coupon.findUnique({ where: { id: params.id } });
    if (!existing) return fail("Coupon not found", 404);
    await prisma.coupon.delete({ where: { id: params.id } }); // redemptions cascade
    await prisma.auditLog.create({ data: { action: "COUPON_DELETE", entity: "Coupon", entityId: params.id, detail: existing.code } });
    return ok({ deleted: true });
  } catch (e) { return handleError(e); }
}
