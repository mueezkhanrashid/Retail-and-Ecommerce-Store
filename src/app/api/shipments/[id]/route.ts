import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { updateShipmentStatus } from "@/server/services/shipments";

export const dynamic = "force-dynamic";

const schema = z.object({ status: z.enum(["PENDING", "SHIPPED", "DELIVERED", "CANCELLED"]) });

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("orders.fulfill");
    if (error) return error;
    const { status } = schema.parse(await req.json());
    const result = await updateShipmentStatus(params.id, status);
    if (!result.ok) return fail(result.error || "Could not update shipment", 409);
    return ok({ status });
  } catch (e) { return handleError(e); }
}
