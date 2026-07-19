import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync } from "@/lib/rate-limit";
import { askAI } from "@/server/services/ai";


export const dynamic = "force-dynamic";
const schema = z.object({
  messages: z.array(z.object({ role: z.string(), content: z.string() })).min(1),
});

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const rl = await rateLimitAsync(`ai:${session!.user.id}`, 30, 60_000);
    if (!rl.ok) return fail(`AI rate limit reached. Try again in ${rl.retryAfter}s.`, 429);
    const { messages } = schema.parse(await req.json());
    const result = await askAI(messages);
    return ok(result);
  } catch (e) { return handleError(e); }
}
