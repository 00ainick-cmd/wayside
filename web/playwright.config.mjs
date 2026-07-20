import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:8788",
    launchOptions: {
      executablePath: process.env.CI ? undefined : "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
    },
  },
  webServer: {
    command: "npx --yes http-server -p 8788 -c-1 --silent .",
    url: "http://127.0.0.1:8788/index.html",
    reuseExistingServer: true,
    timeout: 30000,
  },
});
