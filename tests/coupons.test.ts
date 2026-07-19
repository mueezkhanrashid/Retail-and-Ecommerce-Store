import { test } from "node:test";
import assert from "node:assert/strict";
import { computeCouponDiscount } from "../src/server/services/coupons";

test("coupon PERCENT: computes percentage off the subtotal", () => {
  const r = computeCouponDiscount({ type: "PERCENT", value: 10, maxDiscount: 0 }, 100000);
  assert.equal(r.discount, 10000);
  assert.equal(r.freeShipping, false);
});

test("coupon PERCENT: respects the max-discount cap", () => {
  const r = computeCouponDiscount({ type: "PERCENT", value: 25, maxDiscount: 1000000 }, 10000000);
  // 25% of 10,000,000 = 2,500,000 but capped at 1,000,000
  assert.equal(r.discount, 1000000);
});

test("coupon FIXED: never exceeds the subtotal", () => {
  assert.equal(computeCouponDiscount({ type: "FIXED", value: 50000, maxDiscount: 0 }, 200000).discount, 50000);
  assert.equal(computeCouponDiscount({ type: "FIXED", value: 500000, maxDiscount: 0 }, 200000).discount, 200000);
});

test("coupon FREE_SHIPPING: no line discount, freeShipping flag set", () => {
  const r = computeCouponDiscount({ type: "FREE_SHIPPING", value: 0, maxDiscount: 0 }, 300000);
  assert.equal(r.discount, 0);
  assert.equal(r.freeShipping, true);
});

test("coupon: discount is clamped to >= 0", () => {
  const r = computeCouponDiscount({ type: "PERCENT", value: 0, maxDiscount: 0 }, 100000);
  assert.equal(r.discount, 0);
});

test("coupon FIXED on empty cart yields 0", () => {
  assert.equal(computeCouponDiscount({ type: "FIXED", value: 50000, maxDiscount: 0 }, 0).discount, 0);
});
