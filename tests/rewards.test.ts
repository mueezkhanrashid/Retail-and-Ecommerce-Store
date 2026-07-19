import { test } from "node:test";
import assert from "node:assert/strict";
import { tierProgress } from "../src/server/services/rewards";
import { tierForPoints } from "../src/server/services/loyalty";

test("tierProgress: bronze customer sees SILVER as next tier", () => {
  const p = tierProgress(100);
  assert.equal(p.current, "BRONZE");
  assert.equal(p.next, "SILVER");
  assert.equal(p.nextMin, 500);
  assert.equal(p.pointsToNext, 400);
});

test("tierProgress: silver customer progresses toward GOLD", () => {
  const p = tierProgress(800);
  assert.equal(p.current, "SILVER");
  assert.equal(p.next, "GOLD");
  assert.equal(p.pointsToNext, 700); // 1500 - 800
});

test("tierProgress: platinum is the top tier (no next)", () => {
  const p = tierProgress(5000);
  assert.equal(p.current, "PLATINUM");
  assert.equal(p.next, null);
  assert.equal(p.pointsToNext, 0);
});

test("tierProgress: exactly at a threshold counts as that tier", () => {
  assert.equal(tierForPoints(500), "SILVER");
  assert.equal(tierForPoints(1500), "GOLD");
  assert.equal(tierForPoints(3000), "PLATINUM");
  const p = tierProgress(1500);
  assert.equal(p.current, "GOLD");
  assert.equal(p.next, "PLATINUM");
});
