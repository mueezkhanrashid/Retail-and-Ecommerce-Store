import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTotals, FREE_SHIPPING_THRESHOLD, FLAT_SHIPPING, estimatedDelivery } from "../src/lib/shipping";

test("empty cart has no shipping and zero totals", () => {
  const t = computeTotals(0);
  assert.equal(t.shipping, 0);
  assert.equal(t.grand, 0);
  assert.equal(t.freeShipping, false);
});

test("below threshold charges flat shipping + 17% tax", () => {
  const sub = 100_000; // Rs 1,000
  const t = computeTotals(sub);
  assert.equal(t.shipping, FLAT_SHIPPING);
  assert.equal(t.tax, Math.round(sub * 0.17));
  assert.equal(t.grand, sub + t.tax + FLAT_SHIPPING);
  assert.equal(t.freeShipping, false);
  assert.ok(t.remainingForFreeShipping > 0);
  assert.ok(t.freeShippingProgress > 0 && t.freeShippingProgress < 100);
});

test("at/above threshold unlocks free shipping", () => {
  const t = computeTotals(FREE_SHIPPING_THRESHOLD);
  assert.equal(t.shipping, 0);
  assert.equal(t.freeShipping, true);
  assert.equal(t.remainingForFreeShipping, 0);
  assert.equal(t.freeShippingProgress, 100);
});

test("progress never exceeds 100", () => {
  const t = computeTotals(FREE_SHIPPING_THRESHOLD * 5);
  assert.equal(t.freeShippingProgress, 100);
  assert.equal(t.remainingForFreeShipping, 0);
});

test("estimatedDelivery returns a non-empty range string", () => {
  const s = estimatedDelivery();
  assert.ok(typeof s === "string" && s.includes("–"));
});
