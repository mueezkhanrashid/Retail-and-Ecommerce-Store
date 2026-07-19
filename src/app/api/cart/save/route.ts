import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, handleError } from "@/lib/api";
import { rateLimitAsync, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Save a guest's cart + contact email server-side so we can send an
 * abandoned-cart reminder if they don't complete checkout. Public (session-key
 * based, like the wishlist). Only persists productIds that actually exist.
 */
const schema = z.object({
  sessionKey: z.string().min(4).max(64),
  email: z.string().email().optional().nullable(),
  name: z.string().max(120).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive().max(999) })).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const rl = await rateLimitAsync(`cart-save:${clientIp(req)}`, 30, 60_000);
    if (!rl.ok) return ok({ saved: false }); // silently skip under abuse

    const input = schema.parse(await req.json());

    // Keep only real, active products (avoids FK errors / stale ids).
    const ids = [...new Set(input.items.map((i) => i.productId))];
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      select: { id: true, sellingPrice: true },
    });
    const priceById = new Map(products.map((p) => [p.id, p.sellingPrice]));
    const valid = input.items.filter((i) => priceById.has(i.productId));
    const total = valid.reduce((s, i) => s + Number(priceById.get(i.productId) ?? 0) * i.quantity, 0);

    const cart = await prisma.cart.upsert({
      where: { sessionKey: input.sessionKey },
      update: {
        email: input.email || undefined,
        name: input.name || undefined,
        phone: input.phone || undefined,
        total,
        // Editing the cart again resets the reminder window.
        remindedAt: null,
        items: { deleteMany: {}, create: valid.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
      },
      create: {
        sessionKey: input.sessionKey,
        email: input.email || null,
        name: input.name || null,
        phone: input.phone || null,
        total,
        items: { create: valid.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
      },
    });

    return ok({ saved: true, cartId: cart.id });
  } catch (e) { return handleError(e); }
}

/** Mark a cart converted (called after a successful order) so no reminder fires. */
export async function DELETE(req: NextRequest) {
  try {
    const key = new URL(req.url).searchParams.get("sessionKey");
    if (!key) return ok({ ok: true });
    await prisma.cart.updateMany({ where: { sessionKey: key }, data: { convertedAt: new Date() } });
    return ok({ ok: true });
  } catch (e) { return handleError(e); }
}
