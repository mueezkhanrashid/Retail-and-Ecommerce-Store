import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidRedisUrl, rateLimit } from "../src/lib/rate-limit";

test("isValidRedisUrl accepts redis:// and rediss:// URLs", () => {
  assert.equal(isValidRedisUrl("redis://localhost:6379"), true);
  assert.equal(isValidRedisUrl("rediss://user:pass@host:6380"), true);
});

test("isValidRedisUrl rejects empty / invalid / non-redis URLs (no crash)", () => {
  assert.equal(isValidRedisUrl(""), false);
  assert.equal(isValidRedisUrl("   "), false);
  assert.equal(isValidRedisUrl(undefined), false);
  // The exact bug: an Upstash REST (https) URL pasted into REDIS_URL must be rejected.
  assert.equal(isValidRedisUrl("https://xxx.upstash.io"), false);
  assert.equal(isValidRedisUrl("not a url at all"), false);
});

test("in-memory rate limiter enforces the limit", () => {
  const key = "test:" + Math.random();
  assert.equal(rateLimit(key, 2, 60_000).ok, true);
  assert.equal(rateLimit(key, 2, 60_000).ok, true);
  assert.equal(rateLimit(key, 2, 60_000).ok, false); // 3rd exceeds limit of 2
});
