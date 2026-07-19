import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  code: z.string().min(2).max(40),
  description: z.string().max(300).optional().or(z.literal("")),
  type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]).default("PERCENT"),
  value: z.number().int().min(0).default(0),
  minSubtotal: z.number().int().min(0).default(0),
  maxDiscount: z.number().int().min(0).default(0),
  usageLimit: z.number().int().min(0).default(0),
  perCustomerLimit: z.number().int().min(0).default(0),
  startsAt: z.string().datetime().optional().nullable().or(z.literal("")),
  expiresAt: z.string().datetime().optional().nullable().or(z.literal("")),
  isActive: z.boolean().default(true),
}).strict();

export async function GET() {
  try {
    const { error } = await requireAuth("coupons.read");
    if (error) return error;
    const coupons = await prisma.coupon.findMany({
      include: { _count: { select: { redemptions: true } } },
      orderBy: { createdAt: "desc" },
    });
    return ok(coupons);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("coupons.create");
    if (error) return error;
    const input = createSchema.parse(await req.json());

    const code = input.code.trim().toUpperCase();
    if (input.type === "PERCENT" && (input.value < 1 || input.value > 100)) {
      return fail("Percent coupons must be between 1 and 100.", 422);
    }
    if (input.type === "FIXED" && input.value <= 0) return fail("Fixed coupons need an amount.", 422);

    const existing = await prisma.coupon.findUnique({ where: { code } });
    if (existing) return fail("A coupon with this code already exists.", 409);

    const coupon = await prisma.coupon.create({
      data: {
        code,
        description: input.description || null,
        type: input.type,
        value: input.value,
        minSubtotal: input.minSubtotal,
        maxDiscount: input.maxDiscount,
        usageLimit: input.usageLimit,
        perCustomerLimit: input.perCustomerLimit,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        isActive: input.isActive,
      },
    });
    await prisma.auditLog.create({ data: { action: "COUPON_CREATE", entity: "Coupon", entityId: coupon.id, detail: code } });
    return ok(coupon, { status: 201 });
  } catch (e) { return handleError(e); }
}
