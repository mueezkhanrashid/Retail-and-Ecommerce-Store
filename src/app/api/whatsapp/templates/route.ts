import { requireAuth, ok, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("whatsapp.read");
    if (error) return error;
    const templates = await prisma.whatsAppTemplate.findMany({ orderBy: { name: "asc" } });
    const messages = await prisma.whatsAppMessage.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    return ok({ templates, messages });
  } catch (e) { return handleError(e); }
}
