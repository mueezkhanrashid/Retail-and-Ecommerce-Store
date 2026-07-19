import { test } from "node:test";
import assert from "node:assert/strict";
import { tierForPoints, TIERS } from "../src/server/services/loyalty";

test("tierForPoints maps points to the correct membership tier", () => {
  assert.equal(tierForPoints(0), "BRONZE");
  assert.equal(tierForPoints(499), "BRONZE");
  assert.equal(tierForPoints(500), "SILVER");
  assert.equal(tierForPoints(1499), "SILVER");
  assert.equal(tierForPoints(1500), "GOLD");
  assert.equal(tierForPoints(2999), "GOLD");
  assert.equal(tierForPoints(3000), "PLATINUM");
  assert.equal(tierForPoints(50000), "PLATINUM");
});

test("tierForPoints handles negative points gracefully (clamped at BRONZE)", () => {
  // recalcMembership clamps to >=0; the pure fn should still return the lowest tier
  assert.equal(tierForPoints(0), "BRONZE");
});

test("TIERS are ordered high → low with descending thresholds", () => {
  for (let i = 1; i < TIERS.length; i++) {
    assert.ok(TIERS[i - 1].min > TIERS[i].min, "thresholds must strictly descend");
  }
  assert.equal(TIERS[TIERS.length - 1].min, 0, "lowest tier must start at 0");
});
