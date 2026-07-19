import { NextRequest } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, fail, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";
import { createOrder } from "@/server/services/order";

export const dynamic = "force-dynamic";

// Client sends productId + quantity only; prices are resolved server-side.
const schema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive() })).min(1).max(50),
  customer: z.object({
    name: z.string().min(2).max(120),
    email: z.string().email().optional().or(z.literal("")),
    phone: z.string().max(30).optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(80).optional(),
  }),
  paymentMethod: z.enum(["COD", "EASYPAISA", "JAZZCASH", "BANK", "CASH", "CREDIT"]),
  couponCode: z.string().max(40).optional(),
  useStoreCredit: z.boolean().optional(),
  // Manual-payment proof (Easypaisa/JazzCash/Bank): screenshot URL + optional ref.
  paymentProof: z.string().max(400).optional(),
  paymentRef: z.string().max(120).optional(),
  // Optional delivery instructions + gift message.
  deliveryInstructions: z.string().max(300).optional(),
  isGift: z.boolean().optional(),
  giftMessage: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`checkout:${clientIp(req)}`, 15, 60_000);
    if (!rl.ok) return fail(`Too many requests. Try again in ${rl.retryAfter}s.`, 429);
    const input = schema.parse(await req.json());

    // Resolve the logged-in customer (if any). Required for buying on credit and
    // to reliably attach the order to their account for tracking.
    const session = await getServerSession(authOptions);
    let authedCustomerId: string | undefined;
    if (session?.user?.id) {
      const c = await prisma.customer.findUnique({ where: { userId: session.user.id }, select: { id: true } });
      authedCustomerId = c?.id;
    }
    if (input.paymentMethod === "CREDIT" && !authedCustomerId) {
      return fail("Please sign in to buy on credit.", 401);
    }

    const result = await createOrder({ ...input, channel: "ONLINE", authedCustomerId });
    if (!result.ok) return fail(result.error || "Could not place order", 409);
    return ok(result.order, { status: 201 });
  } catch (e) { return handleError(e); }
}
