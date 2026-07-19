import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

/** Recent login activity for the signed-in user (session management view). */

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const logins = await prisma.auditLog.findMany({
      where: { userId: session!.user.id, action: { in: ["LOGIN", "PASSWORD_CHANGE", "PASSWORD_RESET"] } },
      orderBy: { createdAt: "desc" }, take: 15,
    });
    const user = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { lastLoginAt: true } });
    return ok({ lastLoginAt: user?.lastLoginAt, activity: logins });
  } catch (e) { return handleError(e); }
}
