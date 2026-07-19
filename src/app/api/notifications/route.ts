import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth();
    if (error) return error;
    const notifications = await prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    const unread = notifications.filter(n => !n.read).length;
    return ok({ notifications, unread });
  } catch (e) { return handleError(e); }
}
