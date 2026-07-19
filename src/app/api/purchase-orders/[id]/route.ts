import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { receivePurchaseOrder, receivePurchaseOrderPartial, getPoReceivingState, payPurchaseOrder, requestConfirmPurchaseOrder, approvePurchaseOrder, rejectPurchaseOrder, updatePurchaseOrderLines } from "@/server/services/purchasing";
import { sendEmail, purchaseOrderEmail } from "@/server/services/email";
import { formatMoney, formatDate } from "@/lib/utils";


export const dynamic = "force-dynamic";

/** Email the supplier the (now ORDERED) PO. Best-effort; never throws. */
async function emailSupplierPO(poId: string, buyerName: string | null): Promise<{ emailed: boolean; email: string | null }> {
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { supplier: true, items: { include: { product: { select: { name: true } } } } },
    });
    if (!po?.supplier?.email) return { emailed: false, email: po?.supplier?.email ?? null };
    const html = purchaseOrderEmail({
      supplierName: po.supplier.name,
      contactName: po.supplier.contactName,
      poNumber: po.poNumber,
      items: po.items.map((i) => ({
        name: i.product?.name ?? "Item",
        quantity: i.quantity,
        unitCost: formatMoney(Number(i.unitCost)),
        lineTotal: formatMoney(Number(i.total)),
      })),
      subtotal: formatMoney(Number(po.subtotal)),
      tax: formatMoney(Number(po.tax)),
      total: formatMoney(Number(po.total)),
      buyerName: buyerName ?? "OmniRetail Purchasing",
      expectedAt: po.expectedAt ? formatDate(po.expectedAt) : null,
      notes: po.notes,
    });
    const res = await sendEmail({ to: po.supplier.email, subject: `Purchase Order ${po.poNumber} — OmniRetail`, html });
    return { emailed: !!res.ok, email: po.supplier.email };
  } catch {
    return { emailed: false, email: null };
  }
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("purchasing.read");
    if (error) return error;
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: params.id },
      include: {
        supplier: true,
        items: { include: { product: { select: { name: true, sku: true } } } },
        receipts: { include: { items: true }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!po) return fail("Not found", 404);
    return ok(po);
  } catch (e) { return handleError(e); }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const { action } = body;
    if (action === "confirm") {
      // Confirm a DRAFT PO. If it's at/above the approval threshold it goes to
      // PENDING_APPROVAL instead of ORDERED (no supplier email until approved).
      const { error, session } = await requireAuth("purchasing.create");
      if (error) return error;
      const result = await requestConfirmPurchaseOrder(params.id);
      if (result.needsApproval) {
        return ok({ ...result.po, needsApproval: true, threshold: result.threshold });
      }
      // Below threshold → straight to ORDERED + email supplier.
      const ordered = await prisma.purchaseOrder.update({ where: { id: params.id }, data: { status: "ORDERED" }, include: { supplier: true } });
      await prisma.auditLog.create({ data: { action: "PO_CONFIRM", entity: "PurchaseOrder", entityId: params.id, detail: ordered.poNumber } });
      const emailed = await emailSupplierPO(params.id, session?.user?.name ?? null);
      return ok({ ...ordered, needsApproval: false, emailedSupplier: emailed.emailed, supplierEmail: emailed.email });
    }
    if (action === "approve") {
      const { error, session } = await requireAuth("purchasing.approve");
      if (error) return error;
      const updated = await approvePurchaseOrder(params.id, { id: session?.user?.id, name: session?.user?.name ?? session?.user?.email }, body.note ?? null);
      const emailed = await emailSupplierPO(params.id, session?.user?.name ?? null);
      return ok({ ...updated, emailedSupplier: emailed.emailed, supplierEmail: emailed.email });
    }
    if (action === "reject") {
      const { error, session } = await requireAuth("purchasing.approve");
      if (error) return error;
      const updated = await rejectPurchaseOrder(params.id, { id: session?.user?.id, name: session?.user?.name ?? session?.user?.email }, body.note ?? null);
      return ok(updated);
    }
    if (action === "edit") {
      const { error } = await requireAuth("purchasing.create");
      if (error) return error;
      if (!Array.isArray(body.items) || !body.items.length) return fail("At least one line required", 400);
      const items = body.items
        .map((i: any) => ({ productId: String(i.productId), quantity: Number(i.quantity), unitCost: Number(i.unitCost) }))
        .filter((i: any) => i.productId);
      const updated = await updatePurchaseOrderLines(params.id, { items, expectedAt: body.expectedAt ?? undefined, notes: body.notes ?? undefined });
      return ok(updated);
    }
    if (action === "cancel") {
      const { error } = await requireAuth("purchasing.create");
      if (error) return error;
      const updated = await prisma.purchaseOrder.update({ where: { id: params.id }, data: { status: "CANCELLED" } });
      return ok(updated);
    }
    if (action === "receive") {
      const { error, session } = await requireAuth("purchasing.receive");
      if (error) return error;
      const receivedBy = session?.user?.name ?? session?.user?.email ?? null;
      // Landed-cost charges (freight/duty/other) captured with the receipt.
      const charges = {
        freight: Math.round(Number(body.freight) || 0),
        duty: Math.round(Number(body.duty) || 0),
        otherCharges: Math.round(Number(body.otherCharges) || 0),
      };
      // Line-by-line partial receipt when `lines` provided; otherwise receive all outstanding.
      if (Array.isArray(body.lines) && body.lines.length) {
        const lines = body.lines
          .map((l: any) => ({ poItemId: String(l.poItemId), quantity: Number(l.quantity) }))
          .filter((l: any) => l.poItemId && l.quantity > 0);
        if (!lines.length) return fail("No quantities to receive", 400);
        return ok(await receivePurchaseOrderPartial(params.id, lines, receivedBy, charges));
      }
      return ok(await receivePurchaseOrder(params.id, receivedBy));
    }
    if (action === "receiving-state") {
      const { error } = await requireAuth("purchasing.read");
      if (error) return error;
      return ok(await getPoReceivingState(params.id));
    }
    if (action === "pay") {
      const { error } = await requireAuth("purchasing.pay");
      if (error) return error;
      return ok(await payPurchaseOrder(params.id));
    }
    return fail("Unknown action", 400);
  } catch (e) { return handleError(e); }
}
