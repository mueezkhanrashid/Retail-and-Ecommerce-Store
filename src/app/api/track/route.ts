import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";

/** Public order tracking by order number or tracking code (no auth). */

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const code = new URL(req.url).searchParams.get("code")?.trim();
    if (!code) return fail("Provide an order number or tracking code", 400);
    const order = await prisma.order.findFirst({
      where: { OR: [{ orderNumber: code }, { trackingCode: code }] },
      include: { items: { select: { name: true, quantity: true, unitPrice: true, total: true } } },
    });
    if (!order) return fail("Order not found. Check your order number or tracking code.", 404);
    return ok({
      orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      trackingCode: order.trackingCode, total: order.total, subtotal: order.subtotal,
      tax: order.tax, shipping: order.shipping, createdAt: order.createdAt,
      shippingName: order.shippingName, shippingPhone: order.shippingPhone,
      shippingAddress: order.shippingAddress, shippingCity: order.shippingCity,
      items: order.items,
    });
  } catch (e) { return handleError(e); }
}
