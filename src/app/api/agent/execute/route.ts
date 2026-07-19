import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { executeAction, rejectAction } from "@/server/agent/agent";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  actionId: z.string().min(1),
  decision: z.enum(["confirm", "reject"]),
});

/**
 * Confirm or reject a proposed agent WRITE action. Requires ai.use to reach here;
 * the action's own permission is RE-CHECKED inside executeAction (defence in depth).
 */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const { actionId, decision } = schema.parse(await req.json());
    const ctx = { userId: session!.user.id, permissions: session!.user.permissions || [] };

    const res = decision === "confirm" ? await executeAction(actionId, ctx) : await rejectAction(actionId, ctx);
    if (!res.ok) return fail(res.error || "Failed", 400);
    return ok(res);
  } catch (e) { return handleError(e); }
}
