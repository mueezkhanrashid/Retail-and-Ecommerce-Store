import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";


export const dynamic = "force-dynamic";
const schema = z.object({ current: z.string().min(1), next: z.string().min(6) });

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const { current, next } = schema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { id: session!.user.id } });
    if (!user) return fail("User not found", 404);
    const okPwd = await bcrypt.compare(current, user.passwordHash);
    if (!okPwd) return fail("Current password is incorrect", 400);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
    await prisma.auditLog.create({ data: { userId: user.id, action: "PASSWORD_CHANGE", entity: "User", entityId: user.id } });
    return ok({ changed: true });
  } catch (e) { return handleError(e); }
}
