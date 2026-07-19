import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { getMemories, forgetMemory, rememberFact } from "@/server/agent/memory";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** List the caller's agent memories. */
export async function GET() {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const mems = await getMemories(session!.user.id, 50);
    return ok(mems.map((m) => ({ id: m.id, kind: m.kind, key: m.key, value: m.value, updatedAt: m.updatedAt })));
  } catch (e) { return handleError(e); }
}

const addSchema = z.object({ key: z.string().min(1).max(80), value: z.string().min(1).max(500), kind: z.enum(["FACT", "PREFERENCE", "GOAL"]).optional() });

/** Manually teach the agent something. */
export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const { key, value, kind } = addSchema.parse(await req.json());
    const m = await rememberFact(session!.user.id, key, value, kind ?? "FACT");
    return ok({ id: m.id });
  } catch (e) { return handleError(e); }
}

/** Forget a memory (only the caller's own). */
export async function DELETE(req: NextRequest) {
  try {
    const { error, session } = await requireAuth("ai.use");
    if (error) return error;
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail("Missing id", 400);
    const res = await forgetMemory(session!.user.id, id);
    if (!res.ok) return fail("Not found", 404);
    return ok(res);
  } catch (e) { return handleError(e); }
}
