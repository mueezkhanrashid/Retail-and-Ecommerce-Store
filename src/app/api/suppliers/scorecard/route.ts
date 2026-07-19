import { requireAuth, ok, handleError } from "@/lib/api";
import { getSupplierScorecards } from "@/server/services/supplier-scorecard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { error } = await requireAuth("suppliers.read");
    if (error) return error;
    return ok(await getSupplierScorecards());
  } catch (e) { return handleError(e); }
}
