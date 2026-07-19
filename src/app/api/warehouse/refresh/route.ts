import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { refreshWarehouse } from "@/server/services/warehouse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Trigger the ETL to rebuild the data warehouse (owner/analytics only). */
export async function POST() {
  try {
    const { error } = await requireAuth("reports.export");
    if (error) return error;
    const result = await refreshWarehouse();
    if (!result.ok) return fail(result.log || "ETL failed", 500);
    return ok(result);
  } catch (e) { return handleError(e); }
}
