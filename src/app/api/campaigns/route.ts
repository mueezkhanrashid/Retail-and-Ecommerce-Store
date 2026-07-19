import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, handleError } from "@/lib/api";
import { sendWhatsApp, renderTemplate } from "@/server/services/whatsapp";


export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await requireAuth("crm.read");
    if (error) return error;
    const campaigns = await prisma.campaign.findMany({ orderBy: { createdAt: "desc" } });
    return ok(campaigns);
  } catch (e) { return handleError(e); }
}

const schema = z.object({
  name: z.string().min(2),
  segment: z.string().optional().nullable(),
  message: z.string().min(2),
  send: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("crm.create");
    if (error) return error;
    const input = schema.parse(await req.json());

    let sentCount = 0;
    if (input.send) {
      const where = input.segment && input.segment !== "ALL" ? { segment: input.segment } : {};
      const recipients = await prisma.customer.findMany({ where: { ...where, phone: { not: null } }, select: { name: true, phone: true } });
      for (const r of recipients) {
        if (!r.phone) continue;
        const body = renderTemplate(input.message, { name: r.name });
        await sendWhatsApp(r.phone, body);
        sentCount++;
      }
    }

    const campaign = await prisma.campaign.create({
      data: {
        name: input.name, segment: input.segment || "ALL", message: input.message,
        channel: "WHATSAPP", status: input.send ? "SENT" : "DRAFT",
        sentCount, scheduledAt: input.send ? new Date() : null,
      },
    });
    await prisma.auditLog.create({ data: { action: "CAMPAIGN", entity: "Campaign", entityId: campaign.id, detail: `${input.name} — ${sentCount} sent` } });
    return ok(campaign, { status: 201 });
  } catch (e) { return handleError(e); }
}
