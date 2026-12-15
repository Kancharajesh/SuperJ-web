/**
 * Debug: Inspect the dev.superj.app login flow
 * This script opens a headed browser, navigates to the dev site,
 * takes a screenshot, and dumps all visible input elements so we can
 * build the correct selectors.
 */

import { test } from "@playwright/test";

const DEV_BASE = "https://dev.superj.app";

test("debug: inspect dev login page", async ({ page }) => {
  test.setTimeout(5 * 60 * 1000);

  // Step 1: Go to Login page directly
  console.log("Navigating to dev login page...");
  await page.goto(`${DEV_BASE}/Login?forceLogin=1`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);

  const url1 = page.url();
  console.log("URL after goto /Login:", url1);

  // Dump all inputs
  const inputs = await page.evaluate(() => {
    return [...document.querySelectorAll("input")].map((el, i) => ({
      index: i,
      type: el.type,
      placeholder: el.placeholder,
      ariaLabel: el.getAttribute("aria-label"),
      name: el.name,
      id: el.id,
      class: el.className.substring(0, 60),
      visible: !!(el.offsetParent || el.getClientRects().length),
      value: el.value,
    }));
  });
  console.log("All inputs on page:", JSON.stringify(inputs, null, 2));

  // Dump all buttons
  const buttons = await page.evaluate(() => {
    return [...document.querySelectorAll("button")].map((el, i) => ({
      index: i,
      text: el.textContent?.trim().substring(0, 50),
      type: el.type,
      visible: !!(el.offsetParent || el.getClientRects().length),
    }));
  });
  console.log("All buttons on page:", JSON.stringify(buttons, null, 2));

  // Take screenshot
  await page.screenshot({ path: "artifacts/dev-login-debug.png", fullPage: true });
  console.log("Screenshot saved to artifacts/dev-login-debug.png");

  // Step 2: Try clicking the first visible button to see if it triggers a form
  console.log("\nLooking for phone input or Start Now button...");

  const startBtn = page.getByRole("button", { name: /Start Now/i });
  const hasStartBtn = await startBtn.isVisible({ timeout: 3000 }).catch(() => false);
  console.log("Has Start Now button:", hasStartBtn);

  if (hasStartBtn) {
    await startBtn.click({ force: true });
    await page.waitForTimeout(2000);
    console.log("Clicked Start Now, URL now:", page.url());

    const inputs2 = await page.evaluate(() => {
      return [...document.querySelectorAll("input")].map((el, i) => ({
        index: i,
        type: el.type,
        placeholder: el.placeholder,
        ariaLabel: el.getAttribute("aria-label"),
        visible: !!(el.offsetParent || el.getClientRects().length),
      }));
    });
    console.log("Inputs AFTER clicking Start Now:", JSON.stringify(inputs2, null, 2));

    await page.screenshot({ path: "artifacts/dev-after-start-now.png", fullPage: true });
    console.log("Screenshot saved to artifacts/dev-after-start-now.png");
  }
});
