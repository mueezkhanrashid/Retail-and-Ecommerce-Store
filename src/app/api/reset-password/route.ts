import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/rate-limit";

const schema = z.object({ token: z.string().min(10), password: z.string().min(6) });

export async function POST(req: NextRequest) {
  try {
    const rl = rateLimit(`reset:${clientIp(req)}`, 5, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);
    const { token, password } = schema.parse(await req.json());
    const user = await prisma.user.findFirst({ where: { resetToken: token, resetTokenExp: { gt: new Date() } } });
    if (!user) return fail("Invalid or expired reset token", 400);
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash, resetToken: null, resetTokenExp: null } });
    await prisma.auditLog.create({ data: { userId: user.id, action: "PASSWORD_RESET", entity: "User", entityId: user.id } });
    return ok({ reset: true });
  } catch (e) { return handleError(e); }
}
