import { test } from "node:test";
import assert from "node:assert/strict";
import { linreg } from "../src/server/services/advanced-analytics";

test("linreg fits a perfect upward line exactly", () => {
  // y = 2x + 3  → slope 2, intercept 3
  const y = [3, 5, 7, 9, 11];
  const r = linreg(y);
  assert.ok(Math.abs(r.slope - 2) < 1e-9, `slope ${r.slope}`);
  assert.ok(Math.abs(r.intercept - 3) < 1e-9, `intercept ${r.intercept}`);
  // predicts the next point (x=5) as 13
  assert.ok(Math.abs(r.predict(5) - 13) < 1e-9, `predict ${r.predict(5)}`);
});

test("linreg detects a downward trend", () => {
  const r = linreg([100, 80, 60, 40, 20]);
  assert.ok(r.slope < 0, `slope should be negative, got ${r.slope}`);
  assert.equal(Math.round(r.predict(5)), 0);
});

test("linreg handles flat and empty series safely", () => {
  const flat = linreg([50, 50, 50, 50]);
  assert.ok(Math.abs(flat.slope) < 1e-9);
  assert.equal(Math.round(flat.predict(10)), 50);

  const empty = linreg([]);
  assert.equal(empty.slope, 0);
  assert.equal(empty.predict(3), 0);
});

test("linreg fits a noisy but rising series with positive slope", () => {
  const r = linreg([10, 14, 12, 20, 26, 24, 30]);
  assert.ok(r.slope > 0, `slope ${r.slope}`);
});
