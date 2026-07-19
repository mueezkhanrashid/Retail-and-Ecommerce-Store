import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { createOrder } from "@/server/services/order";

const schema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive() })).min(1),
  customer: z.object({
    name: z.string().min(2), phone: z.string().min(5),
    email: z.string().optional(), address: z.string().optional(), city: z.string().optional(),
  }),
  paymentMethod: z.string().default("COD"),
});

/** Confirm an AI-drafted order. createOrder() resolves prices server-side (never trusts client). */
export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`draft-order:${clientIp(req)}`, 10, 60_000);
    if (!rl.ok) return fail(`Too many attempts. Try again in ${rl.retryAfter}s.`, 429);

    const input = schema.parse(await req.json());
    const result = await createOrder({ items: input.items, customer: input.customer, paymentMethod: input.paymentMethod, channel: "AI" });
    if (!result.ok) return fail(result.error || "Could not place order", 409);
    return ok(result.order, { status: 201 });
  } catch (e) { return handleError(e); }
}
