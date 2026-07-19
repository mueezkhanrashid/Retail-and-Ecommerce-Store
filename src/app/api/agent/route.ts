import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync } from "@/lib/rate-limit";
import { runAgentTurn } from "@/server/agent/agent";
import { getOrCreateConversation, addMessage, getRecentMessages } from "@/server/services/ai-core";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  message: z.string().min(1).max(2000),
});

/** Agentic chat turn. Requires ai.use; tools are further gated per-permission. */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const uid = session!.user.id;
    const rl = await rateLimitAsync(`agent:${uid}`, 20, 60_000);
    if (!rl.ok) return fail(`Agent rate limit reached. Try again in ${rl.retryAfter}s.`, 429);

    const { message } = schema.parse(await req.json());

    // Persisted per-user conversation memory.
    const convo = await getOrCreateConversation(`agent:${uid}`, uid, "Agent");
    const history = await getRecentMessages(convo.id, 8);
    await addMessage(convo.id, "user", message);

    const result = await runAgentTurn(message, history, {
      userId: uid,
      permissions: session!.user.permissions || [],
    });

    await addMessage(convo.id, "assistant", result.reply);
    return ok(result);
  } catch (e) { return handleError(e); }
}
