import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { applyPayment } from "@/server/services/payments";


export const dynamic = "force-dynamic";
const schema = z.object({
  orderNumber: z.string().min(3),
  provider: z.string().default("MANUAL"),
  status: z.enum(["PAID", "FAILED"]).default("PAID"),
});

/** Admin/manual payment recording + gateway simulator (mirrors the webhook). */
export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAuth("orders.update");
    if (error) return error;
    const input = schema.parse(await req.json());
    const result = await applyPayment({ orderNumber: input.orderNumber, status: input.status, provider: input.provider, providerRef: "manual" });
    if (!result.ok) return fail(result.error || "Could not apply payment", 404);
    return ok(result);
  } catch (e) { return handleError(e); }
}
