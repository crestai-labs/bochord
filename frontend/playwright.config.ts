import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BOCHORD_E2E_BASE_URL ?? "http://localhost:8080";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL,
    headless: true,
    // The app shows the language of the browser: the tests find English words.
    locale: "en-US",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
    // The Chromium of CI stops a frame that takes the focus with no key or
    // click in it. This flag gives the same rule on each platform.
    launchOptions: {
      args: ["--enable-blink-features=BlockingFocusWithoutUserActivation"],
    },
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "chromium",
      dependencies: ["setup"],
      testIgnore: /auth\.setup\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/user.json",
      },
    },
    // Safari's engine, for the tests that hold in it. Opt in with
    // BOCHORD_E2E_WEBKIT=1 and --project=webkit.
    ...(process.env.BOCHORD_E2E_WEBKIT
      ? [
          {
            name: "webkit",
            dependencies: ["setup"],
            testIgnore: /auth\.setup\.ts/,
            use: { ...devices["Desktop Safari"], storageState: "e2e/.auth/user.json" },
          },
        ]
      : []),
  ],
});
