import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { completeReturn } from "@/server/services/returns";
import { notifyReturnStatus } from "@/server/services/notify";


export const dynamic = "force-dynamic";
const ALLOWED = ["REQUESTED", "APPROVED", "REJECTED", "COMPLETED"];

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("returns.approve");
    if (error) return error;
    const { status } = await req.json();
    if (!ALLOWED.includes(status)) return fail("Invalid status", 422);

    const ret = await prisma.returnRequest.findUnique({
      where: { id: params.id },
      include: { customer: true, order: { select: { orderNumber: true } } },
    });
    if (!ret) return fail("Not found", 404);

    const recipient = { name: ret.customer?.name, email: ret.customer?.email, phone: ret.contactPhone || ret.customer?.phone };
    const orderNumber = ret.order?.orderNumber || "—";

    // COMPLETED triggers the full refund pipeline (restock, ledger, loyalty, journal)
    if (status === "COMPLETED") {
      const result = await completeReturn(params.id);
      if (!result.ok) return fail(result.error || "Could not complete return", 409);
      notifyReturnStatus({ rmaNumber: ret.rmaNumber, orderNumber, status: "COMPLETED", refund: result.refund }, recipient).catch(() => {});
      return ok({ status: "COMPLETED", refund: result.refund });
    }

    // Simple status transitions (approve / reject / request)
    const updated = await prisma.returnRequest.update({ where: { id: params.id }, data: { status } });
    await prisma.notification.create({ data: { type: "ORDER", title: "Return " + status.toLowerCase(), body: `${ret.rmaNumber} → ${status}`, link: "/admin/returns" } });
    await prisma.auditLog.create({ data: { action: "RETURN_UPDATE", entity: "ReturnRequest", entityId: params.id, detail: status } });
    if (status === "APPROVED" || status === "REJECTED") {
      notifyReturnStatus({ rmaNumber: ret.rmaNumber, orderNumber, status }, recipient).catch(() => {});
    }
    return ok(updated);
  } catch (e) { return handleError(e); }
}
