import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, screenshot: "on", trace: "retain-on-failure" },
  webServer: {
    command: "npm start",
    env: { HOST: "127.0.0.1", PORT: "4173" },
    url: `${baseURL}/health`,
    reuseExistingServer: false,
  },
});
