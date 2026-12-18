import { defineConfig, devices } from "@playwright/test"

const PORT = process.env.PORT || "4321"
const BASE_URL = `http://127.0.0.1:${PORT}`

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: "./test/e2e",
  outputDir: "./test/out",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["github"], ["html"]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-first-failure",
    screenshot: "only-on-failure",
  },

  timeout: 60 * 1000,

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chromium",
        ...(process.env.CI
          ? {
              args: ["--enable-gpu"],
            }
          : {}),
      },
    },
  ],

  webServer: {
    command: process.env.CI ? "pnpm start" : "pnpm dev",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    env: { HOST: "127.0.0.1", PORT },
  },
})
