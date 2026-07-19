import { test } from "node:test";
import assert from "node:assert/strict";
import { referralEligibilityError } from "../src/server/services/referrals";

const base = { code: "FRND1234", referrerId: "cust_A", newCustomerId: "cust_B", alreadyReferred: false };

test("referral: valid code from another customer is eligible", () => {
  assert.equal(referralEligibilityError(base), null);
});

test("referral: empty code rejected", () => {
  assert.equal(referralEligibilityError({ ...base, code: "  " }), "No referral code.");
});

test("referral: unknown code (no referrer) rejected", () => {
  assert.equal(referralEligibilityError({ ...base, referrerId: null }), "Invalid referral code.");
});

test("referral: self-referral rejected", () => {
  assert.equal(referralEligibilityError({ ...base, referrerId: "cust_B" }), "You can't refer yourself.");
});

test("referral: already-referred customer rejected", () => {
  assert.equal(referralEligibilityError({ ...base, alreadyReferred: true }), "This account has already used a referral code.");
});
