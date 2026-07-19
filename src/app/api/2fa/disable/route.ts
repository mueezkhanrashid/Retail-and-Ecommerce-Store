import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function POST() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    await prisma.user.update({ where: { id: session!.user.id }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
    await prisma.auditLog.create({ data: { userId: session!.user.id, action: "2FA_DISABLED", entity: "User", entityId: session!.user.id } });
    return ok({ disabled: true });
  } catch (e) { return handleError(e); }
}
