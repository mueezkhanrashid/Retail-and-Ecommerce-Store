import { prisma } from "@/lib/prisma";
import { salesChat } from "./sales-chat";
import { sendWhatsApp } from "./whatsapp";

/**
 * Handle an inbound WhatsApp message from a customer:
 * - looks up customer by phone (for personalization)
 * - runs the sales agent with per-phone memory (last 10)
 * - replies via UltraMsg (or queues in demo mode)
 * Returns the AI reply so a simulator can display it too.
 */
export async function handleInboundWhatsApp(fromPhone: string, body: string) {
  const phone = fromPhone.replace(/[^\d+]/g, "");
  const customer = await prisma.customer.findFirst({ where: { phone: { contains: phone.replace(/^\+/, "").slice(-7) } } });

  // Log inbound message for the admin WhatsApp log
  await prisma.whatsAppMessage.create({ data: { to: phone, body: `[IN] ${body}`, status: "SENT", provider: "ultramsg-inbound" } });

  const result = await salesChat({
    message: body,
    conversationKey: `wa:${phone}`,
    channel: "WHATSAPP",
    ctx: { customerId: customer?.id ?? null },
  });

  // Send the reply back to the customer
  await sendWhatsApp(phone, result.reply);
  return { reply: result.reply, customerId: customer?.id ?? null, orderIntent: result.orderIntent };
}
