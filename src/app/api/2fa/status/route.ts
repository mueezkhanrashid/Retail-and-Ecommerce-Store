import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const user = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { twoFactorEnabled: true } });
    return ok({ enabled: !!user?.twoFactorEnabled });
  } catch (e) { return handleError(e); }
}
