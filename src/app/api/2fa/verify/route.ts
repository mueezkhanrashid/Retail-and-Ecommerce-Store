import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticator } from "otplib";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
const schema = z.object({ token: z.string().min(6).max(6) });

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const { token } = schema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { id: session!.user.id } });
    if (!user?.twoFactorSecret) return fail("Run 2FA setup first", 400);
    const valid = authenticator.verify({ token, secret: user.twoFactorSecret });
    if (!valid) return fail("Invalid code. Check your authenticator app.", 400);
    await prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabled: true } });
    await prisma.auditLog.create({ data: { userId: user.id, action: "2FA_ENABLED", entity: "User", entityId: user.id } });
    return ok({ enabled: true });
  } catch (e) { return handleError(e); }
}
