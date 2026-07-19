import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { getDashboardStats } from "@/server/services/dashboard";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("dashboard.read");
    if (error) return error;
    const branchId = new URL(req.url).searchParams.get("branchId");
    return ok(await getDashboardStats(branchId || undefined));
  } catch (e) {
    return handleError(e);
  }
}
