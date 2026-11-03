const { test } = require("@playwright/test");

// Seed for the Playwright MCP tools: opens the app so the MCP page is set up.
test("seed", async ({ page }) => {
  await page.goto("/");
});
