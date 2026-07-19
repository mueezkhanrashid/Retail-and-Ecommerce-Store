import { NextRequest } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { salesChat } from "@/server/services/sales-chat";
import type { GiftMode } from "@/server/services/sales-agent";


export const dynamic = "force-dynamic";
const schema = z.object({
  message: z.string().min(1).max(1000),
  sessionKey: z.string().min(4).max(64),
  giftMode: z.string().optional().nullable(),
  budgetMax: z.number().positive().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`sales-chat:${clientIp(req)}`, 20, 60_000);
    if (!rl.ok) return fail(`Slow down a moment — try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());

    // Link to a customer if the visitor is logged in.
    let customerId: string | null = null;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id } });
      customerId = c?.id ?? null;
    }

    const result = await salesChat({
      message: input.message,
      conversationKey: `web:${input.sessionKey}`,
      channel: "WEB",
      ctx: { customerId, giftMode: (input.giftMode as GiftMode) || undefined, budgetMax: input.budgetMax ?? undefined },
    });
    return ok(result);
  } catch (e) { return handleError(e); }
}
