import { prisma } from "@/lib/prisma";
import { broadcast } from "@/server/realtime";
import { notifyOrderShipped, notifyOrderDelivered } from "./notify";

/**
 * Split fulfillment. An order can be fulfilled in multiple shipments, each from
 * a different branch/warehouse. Order-level status is derived from the coverage:
 *  - no shipped qty                 → order stays as-is (PROCESSING/CONFIRMED)
 *  - some but not all items shipped → fulfillmentStatus PARTIAL
 *  - all order items shipped        → fulfillmentStatus FULFILLED + status SHIPPED
 *  - all shipments delivered        → status DELIVERED
 */

/** Remaining quantity still unshipped for each order item. */
export async function getFulfillmentState(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      shipments: { where: { status: { not: "CANCELLED" } }, include: { items: true } },
    },
  });
  if (!order) return null;

  const shippedByItem = new Map<string, number>();
  for (const sh of order.shipments) {
    for (const si of sh.items) shippedByItem.set(si.orderItemId, (shippedByItem.get(si.orderItemId) ?? 0) + si.quantity);
  }

  const items = order.items.map((it) => {
    const shipped = shippedByItem.get(it.id) ?? 0;
    return { orderItemId: it.id, productId: it.productId, name: it.name, orderedQty: it.quantity, shippedQty: shipped, remainingQty: Math.max(0, it.quantity - shipped) };
  });

  const totalRemaining = items.reduce((s, i) => s + i.remainingQty, 0);
  const totalOrdered = items.reduce((s, i) => s + i.orderedQty, 0);

  return { order, items, totalRemaining, totalOrdered, shipments: order.shipments };
}

interface CreateShipmentInput {
  orderId: string;
  branchId?: string | null;
  carrier?: string;
  trackingCode?: string;
  items: { orderItemId: string; quantity: number }[];
}

export async function createShipment(input: CreateShipmentInput) {
  const state = await getFulfillmentState(input.orderId);
  if (!state) return { ok: false, error: "Order not found" };

  const remainingByItem = new Map(state.items.map((i) => [i.orderItemId, i.remainingQty]));
  const validItems = input.items.filter((i) => i.quantity > 0);
  if (!validItems.length) return { ok: false, error: "Select at least one item to ship." };

  for (const it of validItems) {
    const remaining = remainingByItem.get(it.orderItemId);
    if (remaining === undefined) return { ok: false, error: "An item does not belong to this order." };
    if (it.quantity > remaining) return { ok: false, error: `Cannot ship ${it.quantity} — only ${remaining} remaining for that item.` };
  }

  const count = await prisma.shipment.count();
  const shipmentNumber = `SHP-${5000 + count + 1}`;

  const shipment = await prisma.shipment.create({
    data: {
      shipmentNumber,
      orderId: input.orderId,
      branchId: input.branchId ?? state.order.branchId ?? null,
      carrier: input.carrier || null,
      trackingCode: input.trackingCode || null,
      status: "PENDING",
      items: { create: validItems.map((i) => ({ orderItemId: i.orderItemId, quantity: i.quantity })) },
    },
    include: { items: true },
  });

  await syncOrderFulfillment(input.orderId);

  await prisma.auditLog.create({ data: { action: "SHIPMENT_CREATE", entity: "Shipment", entityId: shipment.id, detail: `${shipmentNumber} for order ${state.order.orderNumber}` } });
  broadcast({ type: "ORDER", title: "Shipment created", body: `${shipmentNumber} for ${state.order.orderNumber}`, link: "/admin/orders" });

  return { ok: true, shipment };
}

export async function updateShipmentStatus(shipmentId: string, status: string) {
  const ALLOWED = ["PENDING", "SHIPPED", "DELIVERED", "CANCELLED"];
  if (!ALLOWED.includes(status)) return { ok: false, error: "Invalid status" };

  const shipment = await prisma.shipment.findUnique({ where: { id: shipmentId }, include: { order: { include: { customer: true } } } });
  if (!shipment) return { ok: false, error: "Shipment not found" };

  const data: any = { status };
  if (status === "SHIPPED" && !shipment.shippedAt) data.shippedAt = new Date();
  if (status === "DELIVERED" && !shipment.deliveredAt) data.deliveredAt = new Date();

  await prisma.shipment.update({ where: { id: shipmentId }, data });
  await syncOrderFulfillment(shipment.orderId);

  // Notify the customer on the first shipment going out / delivered.
  const recipient = { name: shipment.order.customer?.name, email: shipment.order.customer?.email, phone: shipment.order.customer?.phone };
  const orderWithTracking = { ...shipment.order, trackingCode: shipment.trackingCode || shipment.order.trackingCode };
  if (status === "SHIPPED") notifyOrderShipped(orderWithTracking, recipient).catch(() => {});
  if (status === "DELIVERED") {
    const st = await getFulfillmentState(shipment.orderId);
    const allDelivered = st?.shipments.every((s) => s.status === "DELIVERED");
    if (allDelivered) notifyOrderDelivered(shipment.order, recipient).catch(() => {});
  }

  await prisma.auditLog.create({ data: { action: "SHIPMENT_UPDATE", entity: "Shipment", entityId: shipmentId, detail: status } });
  return { ok: true };
}

/** Recompute order.fulfillmentStatus + order.status from its shipments. */
export async function syncOrderFulfillment(orderId: string) {
  const state = await getFulfillmentState(orderId);
  if (!state) return;
  const { order, items, totalRemaining, totalOrdered } = state;

  const shippedQty = totalOrdered - totalRemaining;
  let fulfillmentStatus = "UNFULFILLED";
  if (shippedQty > 0 && totalRemaining > 0) fulfillmentStatus = "PARTIAL";
  else if (totalRemaining === 0 && totalOrdered > 0) fulfillmentStatus = "FULFILLED";

  // Derive order status without downgrading terminal states.
  const activeShipments = state.shipments;
  const allDelivered = activeShipments.length > 0 && activeShipments.every((s) => s.status === "DELIVERED");
  const anyShipped = activeShipments.some((s) => ["SHIPPED", "DELIVERED"].includes(s.status));

  const data: any = { fulfillmentStatus };
  if (!["CANCELLED", "RETURNED"].includes(order.status)) {
    if (allDelivered && fulfillmentStatus === "FULFILLED") data.status = "DELIVERED";
    else if (fulfillmentStatus === "FULFILLED" && anyShipped) data.status = "SHIPPED";
    else if (anyShipped) data.status = "PROCESSING";
  }
  await prisma.order.update({ where: { id: orderId }, data });
}
