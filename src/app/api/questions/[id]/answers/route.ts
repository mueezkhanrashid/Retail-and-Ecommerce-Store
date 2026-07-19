import { NextRequest } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({ authorName: z.string().min(2).max(80), body: z.string().min(2).max(1000) });

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const rl = await rateLimitAsync(`answer:${clientIp(req)}`, 10, 60_000);
    if (!rl.ok) return fail(`Too many answers. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());
    const question = await prisma.question.findUnique({ where: { id: params.id }, select: { id: true } });
    if (!question) return fail("Question not found", 404);

    // Determine if the responder is store staff (has a non-customer session).
    let customerId: string | null = null;
    let isStaff = false;
    const session = await getServerSession(authOptions);
    if (session?.user?.id) {
      const role = (session.user as any).role as string | undefined;
      if (role && role !== "CUSTOMER") isStaff = true;
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      customerId = c?.id ?? null;
    }

    const answer = await prisma.answer.create({
      data: { questionId: params.id, customerId, authorName: isStaff ? `${input.authorName} (Store)` : input.authorName, body: input.body, isStaff },
    });
    return ok(answer, { status: 201 });
  } catch (e) { return handleError(e); }
}
