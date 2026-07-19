import { prisma } from "@/lib/prisma";

export interface CouponValidation {
  ok: boolean;
  error?: string;
  coupon?: {
    id: string;
    code: string;
    type: string;
    value: number;
    description: string | null;
  };
  discount?: number;      // paisa off the merchandise subtotal
  freeShipping?: boolean;
}

/**
 * Pure discount calculation for a coupon-like config against a subtotal (paisa).
 * Extracted so it can be unit-tested without a DB. Returns { discount, freeShipping }.
 */
export function computeCouponDiscount(
  coupon: { type: string; value: number; maxDiscount: number },
  subtotal: number,
): { discount: number; freeShipping: boolean } {
  let discount = 0;
  let freeShipping = false;
  if (coupon.type === "PERCENT") {
    discount = Math.floor((subtotal * coupon.value) / 100);
    if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  } else if (coupon.type === "FIXED") {
    discount = Math.min(coupon.value, subtotal);
  } else if (coupon.type === "FREE_SHIPPING") {
    freeShipping = true;
  }
  discount = Math.max(0, Math.min(discount, subtotal));
  return { discount, freeShipping };
}

/**
 * Validate a coupon against a cart and (optionally) a customer, and compute the
 * discount it yields. Pure read — never mutates. Money in paisa.
 *
 * Rules enforced: active flag, date window, min subtotal, total usage limit,
 * per-customer usage limit, and the discount cap for PERCENT coupons.
 */
export async function validateCoupon(
  rawCode: string,
  subtotal: number,
  customerId?: string | null,
): Promise<CouponValidation> {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a promo code." };

  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) return { ok: false, error: "This promo code is not valid." };

  const now = new Date();
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, error: "This promo code is not active yet." };
  if (coupon.expiresAt && now > coupon.expiresAt) return { ok: false, error: "This promo code has expired." };

  if (coupon.minSubtotal > 0 && subtotal < coupon.minSubtotal) {
    return { ok: false, error: `Add more to your cart to use this code (minimum ${(coupon.minSubtotal / 100).toLocaleString()} Rs).` };
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, error: "This promo code has reached its usage limit." };
  }

  if (coupon.perCustomerLimit > 0 && customerId) {
    const used = await prisma.couponRedemption.count({ where: { couponId: coupon.id, customerId } });
    if (used >= coupon.perCustomerLimit) {
      return { ok: false, error: "You have already used this promo code the maximum number of times." };
    }
  }

  // Compute the discount.
  const { discount, freeShipping } = computeCouponDiscount(coupon, subtotal);

  return {
    ok: true,
    coupon: { id: coupon.id, code: coupon.code, type: coupon.type, value: coupon.value, description: coupon.description },
    discount,
    freeShipping,
  };
}

/** Record a redemption and bump the usage counter (call inside order creation). */
export async function redeemCoupon(couponId: string, amount: number, customerId?: string | null, orderId?: string | null) {
  await prisma.$transaction([
    prisma.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } }),
    prisma.couponRedemption.create({ data: { couponId, amount, customerId: customerId ?? null, orderId: orderId ?? null } }),
  ]);
}
