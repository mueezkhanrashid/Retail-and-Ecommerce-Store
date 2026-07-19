import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { getSalesChart, getCategoryChart } from "@/server/services/dashboard";


export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("dashboard.read");
    if (error) return error;
    const branchId = new URL(req.url).searchParams.get("branchId");
    const [sales, categories] = await Promise.all([getSalesChart(14, branchId || undefined), getCategoryChart()]);
    return ok({ sales, categories });
  } catch (e) {
    return handleError(e);
  }
}
