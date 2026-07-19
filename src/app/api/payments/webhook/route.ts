import { NextRequest } from "next/server";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { verifySignature, applyPayment } from "@/server/services/payments";

/**
 * Payment gateway webhook (Easypaisa / JazzCash / bank).
 * Configure your gateway to POST here with an HMAC-SHA256 signature of the raw body
 * in the `x-payment-signature` header. Set PAYMENT_WEBHOOK_SECRET to enforce it.
 *
 * Expected JSON body (normalize per gateway):
 *   { orderNumber, status: "PAID"|"FAILED", provider, providerRef?, amount? }
 */
export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`pay-webhook:${clientIp(req)}`, 60, 60_000);
    if (!rl.ok) return fail("Rate limited", 429);

    const raw = await req.text();
    const signature = req.headers.get("x-payment-signature");
    if (!verifySignature(raw, signature, process.env.PAYMENT_WEBHOOK_SECRET)) {
      return fail("Invalid signature", 401);
    }

    let payload: any;
    try { payload = JSON.parse(raw); } catch { return fail("Invalid JSON", 400); }

    const orderNumber = payload.orderNumber || payload.order_id || payload.merchantOrderId;
    const rawStatus = String(payload.status || payload.transactionStatus || "").toUpperCase();
    const status = ["PAID", "SUCCESS", "COMPLETED", "1"].includes(rawStatus) ? "PAID" : "FAILED";
    const provider = (payload.provider || payload.gateway || "GATEWAY").toUpperCase();

    if (!orderNumber) return fail("orderNumber required", 400);

    const result = await applyPayment({ orderNumber, status, provider, providerRef: payload.providerRef || payload.txnId, amount: payload.amount });
    if (!result.ok) return fail(result.error || "Could not apply payment", 404);
    return ok(result);
  } catch (e) { return handleError(e); }
}

export async function GET() {
  return ok({ status: "OmniRetail payment webhook ready" });
}
