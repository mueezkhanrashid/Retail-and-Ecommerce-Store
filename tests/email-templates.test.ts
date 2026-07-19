import { test } from "node:test";
import assert from "node:assert/strict";
import {
  orderPlacedEmail,
  orderShippedEmail,
  orderDeliveredEmail,
  orderCancelledEmail,
  paymentReceivedEmail,
  emailLayout,
} from "../src/server/services/email";

test("orderPlacedEmail includes items, totals and tracking", () => {
  const html = orderPlacedEmail({
    name: "Ali",
    orderNumber: "ORD-1001",
    trackingCode: "TRK123456",
    items: [{ name: "Sony WH-1000XM5", quantity: 2, lineTotal: "Rs 198,000" }],
    subtotal: "Rs 198,000",
    tax: "Rs 33,660",
    shipping: "Free",
    total: "Rs 231,660",
    paymentMethod: "COD",
  });
  assert.ok(html.includes("ORD-1001"));
  assert.ok(html.includes("Sony WH-1000XM5"));
  assert.ok(html.includes("Rs 231,660"));
  assert.ok(html.includes("TRK123456"));
  assert.ok(html.includes("Ali"));
});

test("shipped/delivered/cancelled/payment emails include order number + name", () => {
  assert.ok(orderShippedEmail("Sara", "ORD-2", "TRK9").includes("ORD-2"));
  assert.ok(orderShippedEmail("Sara", "ORD-2", "TRK9").includes("Sara"));
  assert.ok(orderDeliveredEmail("Sara", "ORD-3").includes("ORD-3"));
  assert.ok(orderCancelledEmail("Sara", "ORD-4").includes("ORD-4"));
  assert.ok(paymentReceivedEmail("Sara", "ORD-5", "Rs 500").includes("Rs 500"));
});

test("emailLayout produces a full HTML document with branding", () => {
  const html = emailLayout("Hi", "<p>Body</p>");
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes("OmniRetail"));
  assert.ok(html.includes("<p>Body</p>"));
});
