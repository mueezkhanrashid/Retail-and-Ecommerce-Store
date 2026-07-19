import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth, ok, fail, handleError } from "@/lib/api";
import { submitCreditPayment, confirmCreditPayment, rejectCreditPayment } from "@/server/services/credit";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["record", "confirm", "reject"]),
  // record:
  amountRs: z.coerce.number().positive().optional(),
  method: z.enum(["EASYPAISA", "JAZZCASH", "CASH", "BANK"]).optional(),
  reference: z.string().max(120).optional(),
  note: z.string().max(300).optional(),
  // confirm/reject:
  paymentId: z.string().optional(),
});

/** Admin: record / confirm / reject a credit installment for this customer. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { error } = await requireAuth("customers.update");
    if (error) return error;
    const body = schema.parse(await req.json());

    if (body.action === "record") {
      if (!body.amountRs) return fail("Enter an amount.", 400);
      const p = await submitCreditPayment({
        customerId: params.id,
        amount: Math.round(body.amountRs * 100),
        method: body.method || "CASH",
        reference: body.reference,
        note: body.note,
        source: "ADMIN",
      });
      return ok({ id: p.id }, { status: 201 });
    }
    if (!body.paymentId) return fail("Missing paymentId.", 400);
    const res = body.action === "confirm"
      ? await confirmCreditPayment(body.paymentId)
      : await rejectCreditPayment(body.paymentId, body.note);
    return ok(res);
  } catch (e) { return handleError(e); }
}
