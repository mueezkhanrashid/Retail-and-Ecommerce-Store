import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { getWarehouseSummary, runOlap, warehouseExists } from "@/server/services/warehouse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Read the ADBMS data-warehouse: summary + curated OLAP result sets. */
export async function GET() {
  try {
    const { error } = await requireAuth("analytics.read");
    if (error) return error;
    if (!warehouseExists()) return ok({ built: false, summary: null, olap: null });
    return ok({ built: true, summary: getWarehouseSummary(), olap: runOlap() });
  } catch (e) { return handleError(e); }
}
