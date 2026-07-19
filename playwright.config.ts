import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E config. Spins up the production server, runs smoke tests.
 * Run: npm run test:e2e   (browsers must be installed: npx playwright install --with-deps chromium)
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  timeout: 30_000,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // `next dev` works regardless of the standalone build output used for Docker.
        command: "npm run dev",
        url: "http://localhost:3000",
        timeout: 120_000,
        reuseExistingServer: !process.env.CI,
        env: {
          DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
          NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "e2e-secret-please-override-0192837465",
          NEXTAUTH_URL: "http://localhost:3000",
        },
      },
});
