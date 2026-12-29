import { defineConfig, devices } from "@playwright/test"

// The tests need the demo data: SEED_DEMO=true npm run db:seed in the server folder.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "computer", use: devices["Desktop Chrome"], testIgnore: "phone.spec.ts" },
    { name: "phone", use: devices["Pixel 7"], testMatch: "phone.spec.ts" },
  ],
  webServer: [
    { command: "npm --prefix ../server start", url: "http://localhost:5000/api/health", reuseExistingServer: true },
    { command: "npm start", url: "http://localhost:3000", reuseExistingServer: true },
  ],
})
