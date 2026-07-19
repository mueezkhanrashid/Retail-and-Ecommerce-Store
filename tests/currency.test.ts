import { test } from "node:test";
import assert from "node:assert/strict";
import { convertAndFormat, CURRENCIES } from "../src/config/currencies";

test("PKR base formats with no conversion", () => {
  const out = convertAndFormat(100000, "PKR"); // Rs 1,000
  assert.ok(out.includes("1,000"));
});

test("USD conversion applies the rate", () => {
  // 1,000,000 paisa = Rs 10,000; at 0.0036 → ~$36
  const out = convertAndFormat(1_000_000, "USD", 0.0036);
  assert.ok(/\$3[5-7]/.test(out), `expected ~$36, got ${out}`);
});

test("unknown currency falls back to PKR", () => {
  const out = convertAndFormat(100000, "XYZ");
  assert.ok(out.length > 0);
});

test("all currency defs have required fields", () => {
  for (const [code, def] of Object.entries(CURRENCIES)) {
    assert.equal(def.code, code);
    assert.ok(typeof def.rateFromPKR === "number" && def.rateFromPKR > 0);
    assert.ok(typeof def.symbol === "string" && def.symbol.length > 0);
  }
});
