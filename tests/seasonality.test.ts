import { test } from "node:test";
import assert from "node:assert/strict";
import { linreg, seasonalIndices } from "../src/server/services/advanced-analytics";

test("seasonalIndices returns null with insufficient history (<13 months)", () => {
  const y = [10, 12, 11, 13, 12, 14]; // 6 months
  const r = linreg(y);
  assert.equal(seasonalIndices(y, 0, r.predict), null);
});

test("seasonalIndices detects a clear December spike over 24 months", () => {
  // Flat base of 100 with a strong +50% spike every December (month index 11).
  const y: number[] = [];
  for (let i = 0; i < 24; i++) {
    const month = i % 12;
    y.push(month === 11 ? 150 : 100);
  }
  const r = linreg(y);
  const idx = seasonalIndices(y, 0, r.predict); // startMonth Jan (0)
  assert.ok(idx !== null, "should detect seasonality");
  // December index (11) must be the highest and >1.
  const peak = idx!.indexOf(Math.max(...idx!));
  assert.equal(peak, 11, `peak month should be December, got index ${peak}`);
  assert.ok(idx![11] > 1.1, `Dec index should be >1.1, got ${idx![11]}`);
  // Indices should average ~1.0 (normalised).
  const avg = idx!.reduce((a, b) => a + b, 0) / 12;
  assert.ok(Math.abs(avg - 1) < 0.02, `indices should normalise to ~1, avg=${avg}`);
});

test("seasonalIndices returns null for a flat (non-seasonal) series", () => {
  const y = Array.from({ length: 18 }, () => 100);
  const r = linreg(y);
  assert.equal(seasonalIndices(y, 0, r.predict), null);
});
