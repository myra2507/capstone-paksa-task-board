// Browser (end-to-end) tests. Run with:  npm run test:e2e
// First time only:  npm install  and  npx playwright install chromium
const { defineConfig } = require("@playwright/test");

const PORT = 8123;

module.exports = defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:" + PORT,
    browserName: "chromium",
    timezoneId: "America/New_York",
    trace: "off",
  },
  webServer: {
    command: "node scripts/serve.js",
    env: { PORT: String(PORT) },
    url: "http://localhost:" + PORT,
    reuseExistingServer: false,
  },
});
