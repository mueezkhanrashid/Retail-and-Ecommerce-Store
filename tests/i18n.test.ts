import { test } from "node:test";
import assert from "node:assert/strict";
import { MESSAGES, LANGUAGES, RETURN_REASONS } from "../src/config/i18n";

test("i18n: every message key has non-empty en + ur translations", () => {
  for (const [key, entry] of Object.entries(MESSAGES)) {
    assert.ok(entry.en && entry.en.length > 0, `missing en for ${key}`);
    assert.ok(entry.ur && entry.ur.length > 0, `missing ur for ${key}`);
  }
});

test("i18n: Urdu is configured as RTL, English as LTR", () => {
  assert.equal(LANGUAGES.ur.dir, "rtl");
  assert.equal(LANGUAGES.en.dir, "ltr");
});

test("i18n: every return reason has en + ur labels and a value", () => {
  for (const r of RETURN_REASONS) {
    assert.ok(r.value.length > 0);
    assert.ok(r.en.length > 0);
    assert.ok(r.ur.length > 0);
  }
  // reasons used by the API schema must be present
  const values = RETURN_REASONS.map((r) => r.value);
  for (const v of ["DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "CHANGED_MIND", "SIZE_FIT", "DAMAGED_SHIPPING", "OTHER"]) {
    assert.ok(values.includes(v), `API reason ${v} missing from dictionary`);
  }
});
