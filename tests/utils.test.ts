import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, slugify, percentChange, genCode } from "../src/lib/utils";

test("formatMoney converts minor units (paisa) to PKR", () => {
  const out = formatMoney(349000); // Rs 3,490
  assert.ok(out.includes("3,490"));
});

test("slugify produces url-safe slugs", () => {
  assert.equal(slugify("iPhone 15 Pro!"), "iphone-15-pro");
  assert.equal(slugify("  Men's  Shirt  "), "men-s-shirt");
});

test("percentChange handles zero baseline", () => {
  assert.equal(percentChange(10, 0), 100);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(150, 100), 50);
});

test("genCode pads numbers", () => {
  assert.equal(genCode("SKU", 7), "SKU-00007");
});
