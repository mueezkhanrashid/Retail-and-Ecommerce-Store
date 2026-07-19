import { test } from "node:test";
import assert from "node:assert/strict";
import { FALLBACK_MODELS } from "../src/server/services/ai-core";

test("AI fallback model list is non-empty and uses current free slugs", () => {
  assert.ok(FALLBACK_MODELS.length >= 3, "should have several fallback models");
  // The deprecated slug that caused the 404 must NOT be the primary/only option.
  assert.notEqual(FALLBACK_MODELS[0], "meta-llama/llama-3.1-8b-instruct:free");
  // Primary should be a known-good current free model.
  assert.ok(FALLBACK_MODELS[0].includes(":free"), "primary fallback should be a free model");
});

test("AI fallback list has no duplicates", () => {
  assert.equal(new Set(FALLBACK_MODELS).size, FALLBACK_MODELS.length);
});
