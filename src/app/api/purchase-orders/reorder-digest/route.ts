import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { sendReorderDigest } from "@/server/services/reorder-digest";

export const dynamic = "force-dynamic";

/** Manually trigger the daily reorder digest email to the purchasing team. */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("purchasing.create");
    if (error) return error;
    const body = await req.json().catch(() => ({}));
    const res = await sendReorderDigest({ to: body?.to ?? null, force: !!body?.force });
    return ok(res);
  } catch (e) { return handleError(e); }
}
