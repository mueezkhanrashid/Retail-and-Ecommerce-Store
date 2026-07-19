import { NextRequest } from "next/server";
import { requireAuth, ok, handleError } from "@/lib/api";
import { getSalesForecast, getCustomerCohorts, getProductPerformance, getInventoryForecast, getRfmSegments } from "@/server/services/advanced-analytics";

export const dynamic = "force-dynamic";

/**
 * Advanced analytics endpoint. `type` selects the dataset:
 *   forecast   → monthly revenue + trend/seasonal projection
 *   cohorts    → customer retention grid + new-vs-returning
 *   products   → product performance (revenue, margin, category, dead stock)
 *   inventory  → demand forecast + reorder suggestions
 *   rfm        → RFM customer segmentation
 *   all        → { forecast, cohorts, products } (default)
 */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireAuth("analytics.read");
    if (error) return error;
    const type = new URL(req.url).searchParams.get("type") ?? "all";

    if (type === "forecast") return ok(await getSalesForecast());
    if (type === "cohorts") return ok(await getCustomerCohorts());
    if (type === "products") return ok(await getProductPerformance());
    if (type === "inventory") return ok(await getInventoryForecast());
    if (type === "rfm") return ok(await getRfmSegments());

    const [forecast, cohorts, products] = await Promise.all([
      getSalesForecast(),
      getCustomerCohorts(),
      getProductPerformance(),
    ]);
    return ok({ forecast, cohorts, products });
  } catch (e) { return handleError(e); }
}
