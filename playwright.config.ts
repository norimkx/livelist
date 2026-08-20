import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// The Playwright process (config + setup + workers) is separate from the
// `next dev` child process spawned by `webServer` below, which loads `.env`
// itself — so we load it here too, since auth.setup.ts needs DATABASE_URL
// and SESSION_SECRET to mint a session cookie directly (see e2e/auth.setup.ts).
// `loadEnvFile` requires Node 20.12+; older Node just skips this and the user
// needs the vars exported in their shell already.
if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(path.resolve(__dirname, ".env"));
  } catch {
    // .env not present — assume vars are already in the environment.
  }
}

const STORAGE_STATE = "playwright/.auth/dev.json";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "mobile-safari",
      use: { ...devices["iPhone 13"], storageState: STORAGE_STATE },
      dependencies: ["setup"],
    },
    {
      name: "desktop-safari",
      use: { ...devices["Desktop Safari"], storageState: STORAGE_STATE },
      dependencies: ["setup"],
    },
    {
      name: "desktop-firefox",
      use: { ...devices["Desktop Firefox"], storageState: STORAGE_STATE },
      dependencies: ["setup"],
    },
    {
      name: "mobile-firefox",
      // Playwright's Firefox doesn't support the mobile device presets
      // (isMobile/touch emulation) that Chromium/WebKit do, so this only
      // narrows the viewport width to trigger `use-is-mobile.tsx`'s
      // `(max-width: 639px)` breakpoint — UA string and touch input still
      // read as desktop Firefox, unlike real Firefox for Android.
      use: {
        ...devices["Desktop Firefox"],
        viewport: { width: 390, height: 844 },
        storageState: STORAGE_STATE,
      },
      dependencies: ["setup"],
    },
  ],
});
