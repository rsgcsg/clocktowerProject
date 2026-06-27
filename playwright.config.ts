import { defineConfig, devices } from "@playwright/test";

const apiPort = Number(process.env.E2E_API_PORT ?? 3200);
const activityPort = Number(process.env.E2E_ACTIVITY_PORT ?? 5174);
const apiBaseUrl = `http://127.0.0.1:${apiPort}`;
const activityBaseUrl = `http://127.0.0.1:${activityPort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000
  },
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: activityBaseUrl,
    trace: "on-first-retry"
  },
  webServer: [
    {
      command: `NODE_ENV=test PORT=${apiPort} npm run dev -w @clocktower/api`,
      url: `${apiBaseUrl}/health`,
      reuseExistingServer: false,
      timeout: 120_000
    },
    {
      command: `VITE_API_BASE_URL=${apiBaseUrl} VITE_SOCKET_URL=${apiBaseUrl} npm run dev -w @clocktower/activity -- --host 127.0.0.1 --port ${activityPort}`,
      url: activityBaseUrl,
      reuseExistingServer: false,
      timeout: 120_000
    }
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});
