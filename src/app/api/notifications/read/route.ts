import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function POST() {
  try {
    const { error } = await requireAuth();
    if (error) return error;
    await prisma.notification.updateMany({ where: { read: false }, data: { read: true } });
    return ok({ marked: true });
  } catch (e) { return handleError(e); }
}
