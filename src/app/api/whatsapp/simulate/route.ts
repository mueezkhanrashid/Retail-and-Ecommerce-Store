import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, handleError } from "@/lib/api";
import { salesChat } from "@/server/services/sales-chat";
import { prisma } from "@/lib/prisma";


export const dynamic = "force-dynamic";
const schema = z.object({ from: z.string().min(5), body: z.string().min(1) });

/**
 * Admin-only WhatsApp simulator: lets staff test the AI sales/order conversation
 * exactly as a customer would over WhatsApp, without a live UltraMsg account.
 * Does NOT send a real message; returns the AI reply for display.
 */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("whatsapp.read");
    if (error) return error;
    const { from, body } = schema.parse(await req.json());
    const phone = from.replace(/[^\d+]/g, "");
    const customer = await prisma.customer.findFirst({ where: { phone: { contains: phone.replace(/^\+/, "").slice(-7) } } });
    const result = await salesChat({ message: body, conversationKey: `wa:${phone}`, channel: "WHATSAPP", ctx: { customerId: customer?.id ?? null } });
    return ok({ reply: result.reply, orderIntent: result.orderIntent, customer: customer?.name ?? null });
  } catch (e) { return handleError(e); }
}
