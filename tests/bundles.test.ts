import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBundlePricing } from "../src/server/services/bundles";

const items = (prices: number[]) => prices.map((p) => ({ quantity: 1, product: { sellingPrice: p } }));

test("computeBundlePricing: explicit price yields correct savings", () => {
  const r = computeBundlePricing(9000, items([5000, 5000])); // list 10000, price 9000
  assert.equal(r.listTotal, 10000);
  assert.equal(r.bundlePrice, 9000);
  assert.equal(r.savings, 1000);
  assert.equal(r.savingsPct, 10);
});

test("computeBundlePricing: price 0 means auto (no discount)", () => {
  const r = computeBundlePricing(0, items([3000, 2000]));
  assert.equal(r.listTotal, 5000);
  assert.equal(r.bundlePrice, 5000);
  assert.equal(r.savings, 0);
  assert.equal(r.savingsPct, 0);
});

test("computeBundlePricing: respects item quantities", () => {
  const r = computeBundlePricing(0, [{ quantity: 3, product: { sellingPrice: 1000 } }]);
  assert.equal(r.listTotal, 3000);
});

test("computeBundlePricing: never returns negative savings when price exceeds list", () => {
  const r = computeBundlePricing(12000, items([5000, 5000])); // price above list
  assert.equal(r.bundlePrice, 12000);
  assert.equal(r.savings, 0);
  assert.equal(r.savingsPct, 0);
});

test("computeBundlePricing: handles empty item list", () => {
  const r = computeBundlePricing(0, []);
  assert.equal(r.listTotal, 0);
  assert.equal(r.bundlePrice, 0);
  assert.equal(r.savingsPct, 0);
});
