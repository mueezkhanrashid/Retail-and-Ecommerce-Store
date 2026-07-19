import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { generateGiftCardCode } from "@/server/services/wallet";
import { sendEmail, giftCardEmail } from "@/server/services/email";
import { formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  amount: z.number().int().positive(), // paisa
  recipientEmail: z.string().email().optional().or(z.literal("")),
  message: z.string().max(300).optional().or(z.literal("")),
  expiresAt: z.string().datetime().optional().nullable().or(z.literal("")),
}).strict();

export async function GET() {
  try {
    const { error } = await requireAuth("giftcards.read");
    if (error) return error;
    const cards = await prisma.giftCard.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    return ok(cards);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("giftcards.create");
    if (error) return error;
    const input = schema.parse(await req.json());

    // Unique code (retry a few times on the astronomically unlikely collision).
    let code = generateGiftCardCode();
    for (let i = 0; i < 5 && (await prisma.giftCard.findUnique({ where: { code } })); i++) code = generateGiftCardCode();

    const card = await prisma.giftCard.create({
      data: {
        code,
        initialAmount: input.amount,
        balance: input.amount,
        status: "ACTIVE",
        recipientEmail: input.recipientEmail || null,
        message: input.message || null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      },
    });

    if (input.recipientEmail) {
      sendEmail({ to: input.recipientEmail, subject: "You've received a gift card! 🎁", html: giftCardEmail({ code, amount: formatMoney(input.amount), message: input.message }) }).catch(() => {});
    }
    await prisma.auditLog.create({ data: { action: "GIFTCARD_CREATE", entity: "GiftCard", entityId: card.id, detail: `${code} ${formatMoney(input.amount)}` } });
    return ok(card, { status: 201 });
  } catch (e) { return handleError(e); }
}
