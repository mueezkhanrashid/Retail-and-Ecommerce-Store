import { test, expect } from "@playwright/test";

// ============================================================
// OmniRetail ERP — E2E smoke tests (critical user journeys)
// Requires a seeded database (npm run setup) and Chromium installed.
// ============================================================

test.describe("Public storefront", () => {
  test("landing page loads with hero + CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/OmniRetail/);
    await expect(page.getByRole("link", { name: /Browse Store/i }).first()).toBeVisible();
  });

  test("shop lists products", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: /Shop All Products/i })).toBeVisible();
    // At least one product card with a price renders
    await expect(page.getByText(/Rs/).first()).toBeVisible({ timeout: 15_000 });
  });

  test("AI sales chat widget opens and replies", async ({ page }) => {
    await page.goto("/shop");
    await page.getByRole("button", { name: /Chat with Aria/i }).click();
    await expect(page.getByText(/I'm Aria/i)).toBeVisible();
    await page.getByPlaceholder(/Ask Aria/i).fill("Show me your best sellers");
    await page.getByPlaceholder(/Ask Aria/i).press("Enter");
    // Assistant responds (LLM or fallback)
    await expect(page.getByText(/Rs|stock|pick/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test("order tracking page works", async ({ page }) => {
    await page.goto("/track");
    await expect(page.getByRole("heading", { name: /Track Your Order/i })).toBeVisible();
  });
});

test.describe("Authentication & admin", () => {
  test("admin redirects to login when unauthenticated", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("admin can log in and see the dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill("admin@omniretail.pk");
    await page.getByLabel(/Password/i).fill("password123");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /Dashboard/i })).toBeVisible();
  });
});
