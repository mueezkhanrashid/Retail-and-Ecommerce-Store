/**
 * Shared cart / shipping economics so the cart, checkout and progress bar all
 * agree. All money is in minor units (paisa).
 */
export const FREE_SHIPPING_THRESHOLD = 500_000; // Rs 5,000
export const FLAT_SHIPPING = 25_000; // Rs 250
export const TAX_RATE = 0.17; // 17% GST

export interface CartTotals {
  subtotal: number;
  tax: number;
  shipping: number;
  grand: number;
  freeShipping: boolean;
  remainingForFreeShipping: number; // 0 once threshold met
  freeShippingProgress: number; // 0–100
}

export function computeTotals(subtotal: number): CartTotals {
  const tax = Math.round(subtotal * TAX_RATE);
  const freeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = subtotal > 0 && !freeShipping ? FLAT_SHIPPING : 0;
  const remaining = freeShipping ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  return {
    subtotal,
    tax,
    shipping,
    grand: subtotal + tax + shipping,
    freeShipping,
    remainingForFreeShipping: remaining,
    freeShippingProgress: progress,
  };
}

/** Estimated delivery window text, e.g. "Fri, 4 Jul – Mon, 7 Jul". */
export function estimatedDelivery(minDays = 2, maxDays = 5): string {
  const fmt = (d: Date) => d.toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" });
  const from = new Date();
  from.setDate(from.getDate() + minDays);
  const to = new Date();
  to.setDate(to.getDate() + maxDays);
  return `${fmt(from)} – ${fmt(to)}`;
}
