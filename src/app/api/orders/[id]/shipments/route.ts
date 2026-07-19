import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { getFulfillmentState, createShipment } from "@/server/services/shipments";

export const dynamic = "force-dynamic";

const schema = z.object({
  branchId: z.string().optional().nullable(),
  carrier: z.string().max(80).optional(),
  trackingCode: z.string().max(80).optional(),
  items: z.array(z.object({ orderItemId: z.string().min(1), quantity: z.number().int().min(1) })).min(1).max(50),
}).strict();

// Fulfillment state (remaining quantities + existing shipments) for the order.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("orders.read");
    if (error) return error;
    const state = await getFulfillmentState(params.id);
    if (!state) return fail("Order not found", 404);
    return ok({
      orderNumber: state.order.orderNumber,
      items: state.items,
      shipments: state.shipments,
      totalRemaining: state.totalRemaining,
      fulfillmentStatus: state.order.fulfillmentStatus,
    });
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("orders.fulfill");
    if (error) return error;
    const input = schema.parse(await req.json());
    const result = await createShipment({ orderId: params.id, ...input });
    if (!result.ok) return fail(result.error || "Could not create shipment", 409);
    return ok(result.shipment, { status: 201 });
  } catch (e) { return handleError(e); }
}
