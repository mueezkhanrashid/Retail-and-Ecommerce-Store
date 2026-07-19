import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { broadcast } from "@/server/realtime";
import { notifyReturnRequested } from "@/server/services/notify";

export const dynamic = "force-dynamic";

// Customers may request a return only for orders that were actually received.
const RETURNABLE_STATUSES = ["DELIVERED", "SHIPPED"];
const RETURN_WINDOW_DAYS = 14;

const itemSchema = z.object({ orderItemId: z.string().min(1), quantity: z.number().int().min(1).max(999) });
const createSchema = z.object({
  orderId: z.string().min(1),
  reason: z.enum(["DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "CHANGED_MIND", "SIZE_FIT", "DAMAGED_SHIPPING", "OTHER"]),
  comment: z.string().max(1000).optional().or(z.literal("")),
  resolution: z.enum(["REFUND", "EXCHANGE", "STORE_CREDIT"]).default("REFUND"),
  contactPhone: z.string().max(40).optional().or(z.literal("")),
  items: z.array(itemSchema).min(1, "Select at least one item to return").max(50),
}).strict();

export async function GET() {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id } });
    if (!customer) return ok([]);
    const returns = await prisma.returnRequest.findMany({
      where: { customerId: customer.id },
      include: { items: true, order: { select: { orderNumber: true } } },
      orderBy: { createdAt: "desc" },
    });
    return ok(returns);
  } catch (e) { return handleError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const { error, session } = await requireAuth();
    if (error) return error;
    const customer = await prisma.customer.findUnique({ where: { userId: session!.user.id } });
    if (!customer) return fail("Customer profile not found", 404);

    const input = createSchema.parse(await req.json());

    const order = await prisma.order.findUnique({
      where: { id: input.orderId },
      include: { items: { include: { product: { select: { id: true, name: true } } } } },
    });
    // Ownership check — prevents IDOR on other customers' orders.
    if (!order || order.customerId !== customer.id) return fail("Order not found", 404);

    if (!RETURNABLE_STATUSES.includes(order.status)) {
      return fail(`This order is not eligible for a return (status: ${order.status}).`, 409);
    }
    // Return window
    const ageDays = (Date.now() - new Date(order.createdAt).getTime()) / 86400000;
    if (ageDays > RETURN_WINDOW_DAYS) {
      return fail(`The ${RETURN_WINDOW_DAYS}-day return window for this order has passed. Please contact support.`, 409);
    }

    // Map requested items to real order items & validate quantities.
    const orderItemById = new Map(order.items.map((it) => [it.id, it]));
    // Quantities already requested across prior (non-rejected) returns for this order.
    const prior = await prisma.returnItem.findMany({
      where: { returnRequest: { orderId: order.id, status: { not: "REJECTED" } } },
      select: { productId: true, quantity: true },
    });
    const alreadyByProduct = new Map<string, number>();
    for (const p of prior) if (p.productId) alreadyByProduct.set(p.productId, (alreadyByProduct.get(p.productId) ?? 0) + p.quantity);

    const returnItems: { productId: string; name: string; quantity: number; unitPrice: number }[] = [];
    let refundAmount = 0;
    for (const reqItem of input.items) {
      const oi = orderItemById.get(reqItem.orderItemId);
      if (!oi) return fail("An item does not belong to this order.", 422);
      const already = alreadyByProduct.get(oi.productId) ?? 0;
      const remaining = oi.quantity - already;
      if (reqItem.quantity > remaining) {
        return fail(`You can return at most ${remaining} of "${oi.name}".`, 422);
      }
      returnItems.push({ productId: oi.productId, name: oi.name, quantity: reqItem.quantity, unitPrice: oi.unitPrice });
      refundAmount += oi.unitPrice * reqItem.quantity;
    }
    if (!returnItems.length) return fail("No returnable items selected.", 422);

    const count = await prisma.returnRequest.count();
    const rmaNumber = `RMA-${2000 + count + 1}`;

    const created = await prisma.returnRequest.create({
      data: {
        rmaNumber,
        orderId: order.id,
        customerId: customer.id,
        type: input.resolution === "EXCHANGE" ? "EXCHANGE" : "RETURN",
        reason: input.reason,
        comment: input.comment || null,
        resolution: input.resolution,
        contactPhone: input.contactPhone || customer.phone || null,
        refundAmount,
        status: "REQUESTED",
        items: { create: returnItems },
      },
      include: { items: true },
    });

    await prisma.notification.create({
      data: { type: "ORDER", title: "New return request", body: `${rmaNumber} for ${order.orderNumber} (${input.reason})`, link: "/admin/returns" },
    });
    broadcast({ type: "ORDER", title: "New return request", body: `${rmaNumber} — ${order.orderNumber}`, link: "/admin/returns" });
    await prisma.auditLog.create({ data: { action: "RETURN_REQUEST", entity: "ReturnRequest", entityId: created.id, detail: `${rmaNumber} by customer` } });

    notifyReturnRequested(
      { rmaNumber, orderNumber: order.orderNumber, resolution: input.resolution, items: returnItems.map((i) => ({ name: i.name, quantity: i.quantity })) },
      { name: customer.name, email: customer.email, phone: input.contactPhone || customer.phone },
    ).catch(() => {});

    return ok(created, { status: 201 });
  } catch (e) { return handleError(e); }
}
