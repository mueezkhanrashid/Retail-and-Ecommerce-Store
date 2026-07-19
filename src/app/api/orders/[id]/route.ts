import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { notifyOrderStatus, notifyPaymentReceived } from "@/server/services/notify";


export const dynamic = "force-dynamic";
const patchSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED", "PARTIAL", "AWAITING_CONFIRMATION", "CREDIT"]).optional(),
  // Convenience action: confirm a customer's uploaded manual payment.
  confirmPayment: z.boolean().optional(),
  rejectPayment: z.boolean().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("orders.read");
    if (error) return error;
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: { customer: true, items: true, invoice: true },
    });
    if (!order) return fail("Not found", 404);
    return ok(order);
  } catch (e) { return handleError(e); }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("orders.update");
    if (error) return error;
    const { status, paymentStatus, confirmPayment, rejectPayment } = patchSchema.parse(await req.json());
    const before = await prisma.order.findUnique({ where: { id: params.id } });
    if (!before) return fail("Not found", 404);

    // Build the update. "Confirm payment" marks it PAID and moves the order to
    // CONFIRMED (the first tracking phase after "Placed"); "reject" flags it back
    // to the customer.
    const data: any = {};
    if (status) data.status = status;
    if (paymentStatus) data.paymentStatus = paymentStatus;
    if (confirmPayment) { data.paymentStatus = "PAID"; if (before.status === "PENDING") data.status = "CONFIRMED"; }
    if (rejectPayment) { data.paymentStatus = "UNPAID"; }

    const order = await prisma.order.update({
      where: { id: params.id },
      data,
      include: { customer: true },
    });
    await prisma.notification.create({ data: { type: "ORDER", title: "Order updated", body: order.orderNumber + " → " + order.status } });
    await prisma.auditLog.create({ data: { action: "ORDER_UPDATE", entity: "Order", entityId: order.id, detail: order.status } });

    // Customer notifications on meaningful transitions (best-effort, non-blocking).
    const recipient = {
      name: order.customer?.name || order.shippingName,
      email: order.customer?.email,
      phone: order.customer?.phone || order.shippingPhone,
    };
    if (order.status !== before.status) {
      notifyOrderStatus(order, recipient, order.status).catch(() => {});
    }
    if (order.paymentStatus === "PAID" && before.paymentStatus !== "PAID") {
      notifyPaymentReceived(order, recipient).catch(() => {});
    }
    return ok(order);
  } catch (e) { return handleError(e); }
}
