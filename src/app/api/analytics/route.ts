import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { getAnalytics } from "@/server/services/analytics";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("analytics.read");
    if (error) return error;
    const range = (new URL(req.url).searchParams.get("range") as any) ?? "monthly";
    return ok(await getAnalytics(range));
  } catch (e) { return handleError(e); }
}
