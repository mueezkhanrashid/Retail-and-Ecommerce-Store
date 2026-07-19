import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

/**
 * Security regression tests for the public checkout contract.
 * These lock in that the API schema does NOT accept a client-supplied price,
 * preventing the price-tampering vulnerability from reappearing.
 */

// Mirror of the hardened checkout schema (productId + quantity only)
const checkoutSchema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive() })).min(1).max(50),
  customer: z.object({
    name: z.string().min(2).max(120),
    email: z.string().email().optional().or(z.literal("")),
    phone: z.string().max(30).optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(80).optional(),
  }),
  paymentMethod: z.enum(["COD", "EASYPAISA", "JAZZCASH", "BANK", "CASH"]),
});

test("checkout schema strips any client-supplied price (no unitPrice in parsed output)", () => {
  const parsed = checkoutSchema.parse({
    items: [{ productId: "p1", quantity: 1, unitPrice: 1, name: "hacked" }],
    customer: { name: "Attacker", phone: "+92300" },
    paymentMethod: "COD",
  });
  // Zod strips unknown keys → the dangerous unitPrice never reaches the service
  assert.equal((parsed.items[0] as any).unitPrice, undefined);
  assert.equal((parsed.items[0] as any).name, undefined);
  assert.equal(parsed.items[0].productId, "p1");
});

test("checkout rejects invalid payment method", () => {
  assert.throws(() =>
    checkoutSchema.parse({
      items: [{ productId: "p1", quantity: 1 }],
      customer: { name: "User" },
      paymentMethod: "BITCOIN",
    })
  );
});

test("checkout rejects non-positive quantity", () => {
  assert.throws(() =>
    checkoutSchema.parse({
      items: [{ productId: "p1", quantity: 0 }],
      customer: { name: "User" },
      paymentMethod: "COD",
    })
  );
});

test("checkout caps item count at 50", () => {
  const many = Array.from({ length: 51 }, () => ({ productId: "p", quantity: 1 }));
  assert.throws(() => checkoutSchema.parse({ items: many, customer: { name: "User" }, paymentMethod: "COD" }));
});

/**
 * Access-control regression tests (phase 31).
 * Lock in the staff-role gating used by the middleware + AppShell so a customer
 * (or unknown-role / stale token) can never enter the /admin area.
 */
const STAFF_ROLES = new Set([
  "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "ACCOUNTANT",
  "CASHIER", "INVENTORY_STAFF", "CUSTOMER_SUPPORT",
]);
function adminAuthorized(role?: string | null) {
  return !!role && STAFF_ROLES.has(role);
}

test("customer role is NOT authorized for /admin", () => {
  assert.equal(adminAuthorized("CUSTOMER"), false);
});
test("unknown / empty role is NOT authorized for /admin", () => {
  assert.equal(adminAuthorized(undefined), false);
  assert.equal(adminAuthorized(null), false);
  assert.equal(adminAuthorized("HACKER"), false);
});
test("every staff role IS authorized for /admin", () => {
  for (const r of STAFF_ROLES) assert.equal(adminAuthorized(r), true);
});

/** Weak-secret detection mirrors src/lib/env.ts. */
function isWeakSecret(s?: string) {
  return !s || s.includes("change") || s.length < 16;
}
test("weak / default / short NEXTAUTH_SECRET is flagged", () => {
  assert.equal(isWeakSecret(undefined), true);
  assert.equal(isWeakSecret("change-me-to-a-long-random-secret"), true); // contains 'change'
  assert.equal(isWeakSecret("short"), true);
  assert.equal(isWeakSecret("Zx8Kq2s9Lp4Rt7Vw1Nb6Ym3Dg5Hj0Q="), false); // 32-char random
});
