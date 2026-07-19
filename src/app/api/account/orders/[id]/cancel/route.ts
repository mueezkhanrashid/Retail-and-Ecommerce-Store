import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { addStock } from "@/server/services/inventory";
import { broadcast } from "@/server/realtime";
import { notifyOrderCancelled } from "@/server/services/notify";

/**
 * Customer self-service order cancellation.
 * Only the owning customer can cancel, and only while the order is still
 * PENDING or CONFIRMED (i.e. not yet processing/shipped). Restocks inventory,
 * reverses loyalty points earned, marks the order CANCELLED and the invoice
 * (if any) CANCELLED. Keeps data flow consistent with the returns pipeline.
 */

export const dynamic = "force-dynamic";
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;

    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id } });
    if (!customer) return fail("Customer profile not found", 404);

    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: { items: true },
    });
    if (!order || order.customerId !== customer.id) return fail("Order not found", 404);

    if (!["PENDING", "CONFIRMED"].includes(order.status)) {
      return fail(`This order can no longer be cancelled (status: ${order.status}). Please contact support.`, 409);
    }

    const branch = await prisma.branch.findFirst();

    // Restock items that were deducted at order time.
    if (branch) {
      for (const item of order.items) {
        await addStock(item.productId, branch.id, item.quantity, "RETURN", `CANCEL-${order.orderNumber}`);
        await prisma.product.update({
          where: { id: item.productId },
          data: { soldCount: { decrement: item.quantity } },
        }).catch(() => {});
      }
    }

    // Reverse loyalty points earned on this order (1 pt / Rs 100 basis).
    const points = Math.floor(order.total / 10000);
    if (points > 0) {
      await prisma.customer.update({
        where: { id: customer.id },
        data: { loyaltyPoints: { decrement: points }, totalSpent: { decrement: order.total } },
      });
    }

    await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    await prisma.invoice.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED" } });

    await prisma.notification.create({
      data: { type: "ORDER", title: "Order cancelled", body: `${order.orderNumber} cancelled by customer`, link: "/admin/orders" },
    });
    broadcast({ type: "ORDER", title: "Order cancelled", body: `${order.orderNumber} cancelled by customer`, link: "/admin/orders" });
    await prisma.auditLog.create({ data: { action: "ORDER_CANCEL", entity: "Order", entityId: order.id, detail: "cancelled by customer" } });

    // Confirmation notification (best-effort).
    notifyOrderCancelled(order, { name: customer.name, email: customer.email, phone: customer.phone }).catch(() => {});

    return ok({ status: "CANCELLED" });
  } catch (e) { return handleError(e); }
}
