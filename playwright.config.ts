import { defineConfig, devices } from "@playwright/test";

// Run through `npm run test:browser`, which starts the app and a throwaway database first.
// "localhost", not 127.0.0.1: Next.js sends people to localhost, and the app's security rules treat the two as different sites.
const baseURL = (process.env.FLOWS_BASE_URL ?? "").replace("127.0.0.1", "localhost");

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  // Recording known problems writes one file, so only one test may run at a time then.
  workers: process.env.UPDATE_KNOWN_ISSUES ? 1 : 4,
  forbidOnly: true,
  reporter: "list",
  timeout: 45_000,
  use: { ...devices["Desktop Chrome"], baseURL, serviceWorkers: "block", actionTimeout: 10_000, trace: "retain-on-failure", screenshot: "only-on-failure" },
});
