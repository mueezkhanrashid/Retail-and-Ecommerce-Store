import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";

export const dynamic = "force-dynamic";

const RETURNABLE_STATUSES = ["DELIVERED", "SHIPPED"];
const RETURN_WINDOW_DAYS = 14;

/**
 * Returns the customer's orders that are eligible for a return, each item
 * annotated with the quantity still returnable (ordered qty minus already
 * requested). If ?orderId= is passed, returns just that order (for the form).
 */
export async function GET(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id } });
    if (!customer) return ok([]);

    const orderId = new URL(req.url).searchParams.get("orderId");

    const orders = await prisma.order.findMany({
      where: {
        customerId: customer.id,
        status: { in: RETURNABLE_STATUSES },
        ...(orderId ? { id: orderId } : {}),
      },
      include: { items: { include: { product: { select: { slug: true } } } } },
      orderBy: { createdAt: "desc" },
    });

    // Prior return quantities per order/product (non-rejected).
    const priorRows = await prisma.returnItem.findMany({
      where: { returnRequest: { customerId: customer.id, status: { not: "REJECTED" } } },
      select: { productId: true, quantity: true, returnRequest: { select: { orderId: true } } },
    });
    const priorKey = (oId: string, pId: string) => `${oId}::${pId}`;
    const prior = new Map<string, number>();
    for (const r of priorRows) {
      if (r.productId && r.returnRequest?.orderId) {
        const k = priorKey(r.returnRequest.orderId, r.productId);
        prior.set(k, (prior.get(k) ?? 0) + r.quantity);
      }
    }

    const now = Date.now();
    const result = orders.map((o) => {
      const ageDays = (now - new Date(o.createdAt).getTime()) / 86400000;
      const withinWindow = ageDays <= RETURN_WINDOW_DAYS;
      const items = o.items.map((it) => {
        const already = prior.get(priorKey(o.id, it.productId)) ?? 0;
        return {
          orderItemId: it.id, productId: it.productId, name: it.name, slug: it.product?.slug ?? null,
          unitPrice: it.unitPrice, orderedQty: it.quantity, returnableQty: Math.max(0, it.quantity - already),
        };
      });
      return {
        id: o.id, orderNumber: o.orderNumber, status: o.status, total: o.total,
        createdAt: o.createdAt, withinWindow,
        returnable: withinWindow && items.some((i) => i.returnableQty > 0),
        items,
      };
    });

    if (orderId) {
      if (!result.length) return fail("Order not found or not eligible for return.", 404);
      return ok(result[0]);
    }
    return ok(result);
  } catch (e) { return handleError(e); }
}
