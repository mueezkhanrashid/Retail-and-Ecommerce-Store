import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { getProfitAndLoss, type PnlPeriod } from "@/server/services/pnl";

export const dynamic = "force-dynamic";

/** Real profit & loss statement for a period. ?period=this_month|last_month|this_year|last_30|all */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("accounting.read");
    if (error) return error;
    const period = (new URL(req.url).searchParams.get("period") as PnlPeriod) ?? "this_month";
    return ok(await getProfitAndLoss(period));
  } catch (e) { return handleError(e); }
}
