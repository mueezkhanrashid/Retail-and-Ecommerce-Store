import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { applyReferralCode } from "@/server/services/referrals";

const schema = z.object({
  name: z.string().min(2), email: z.string().email(), password: z.string().min(6),
  phone: z.string().optional(),
  referralCode: z.string().max(40).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rl = rateLimit(`register:${clientIp(req)}`, 5, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);
    const input = schema.parse(await req.json());
    const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) return fail("Email already registered", 409);
    const role = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
    if (!role) return fail("Customer role missing", 500);
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await prisma.user.create({
      data: {
        name: input.name, email: input.email.toLowerCase(), passwordHash, roleId: role.id, phone: input.phone,
        customer: { create: { name: input.name, email: input.email.toLowerCase(), phone: input.phone } },
      },
      include: { customer: true },
    });

    // Link a referral if a valid code was supplied (best-effort — never blocks signup).
    let referredBy: string | null = null;
    if (input.referralCode && user.customer) {
      const r = await applyReferralCode(user.customer.id, input.referralCode).catch(() => null);
      if (r?.ok) referredBy = r.referrerName;
    }
    return ok({ id: user.id, referredBy }, { status: 201 });
  } catch (e) { return handleError(e); }
}
