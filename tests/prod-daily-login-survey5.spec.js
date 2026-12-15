/**
 * Production daily run (superj.app): log in, then answer the 5th survey
 * card on the Home feed.
 *
 * Steps:
 *   1. Desktop sign-in with PHONE_NUMBER and the static OTP.
 *   2. Land on /Home and locate the 5th "Start Survey" card (index 4).
 *   3. Open it, pass consent/security check, answer every question by type
 *      until the finish screen.
 *
 * If the 5th card's survey was already completed, the test fails with a
 * clear message instead of answering a different survey.
 */

import { test, expect } from "@playwright/test";
import { PHONE_NUMBER } from "../utils/config.js";

const STATIC_OTP = "777777";
const SURVEY_INDEX = 4; // 5th survey card on /Home (0-based)

// Starting a survey asks for browser location; headless runs must grant it.
// Coordinates are an assumption (central Bangalore) and can be changed.
test.use({
  permissions: ["geolocation"],
  geolocation: { latitude: 12.9716, longitude: 77.5946 },
});

async function answerCurrentQuestion(page) {
  const kind = await page.evaluate(() => {
    const visible = (el) => !!(el.offsetParent || el.getClientRects().length);
    if ([...document.querySelectorAll("input[type=radio]")].some(visible)) return "radio";
    if ([...document.querySelectorAll("input[type=checkbox]")].some(visible)) return "checkbox";
    if ([...document.querySelectorAll("select")].some(visible)) return "select";
    if ([...document.querySelectorAll("input[type=text], input:not([type]), input[type=number], textarea")].some(visible)) return "text";
    return "none";
  });

  if (kind === "radio") {
    const radios = page.locator("input[type=radio]");
    const count = await radios.count();
    await radios.nth(Math.floor(Math.random() * count)).check({ force: true });
  } else if (kind === "checkbox") {
    await page.locator("input[type=checkbox]").first().check({ force: true });
  } else if (kind === "select") {
    await page.locator("select").first().selectOption({ index: 1 });
  } else if (kind === "text") {
    await page
      .locator("input[type=text], input:not([type]), input[type=number], textarea")
      .first()
      .fill("Not sure");
  }
  return kind;
}

test("production: daily login, then answer survey #5 on Home", async ({ page }) => {
  test.setTimeout(20 * 60 * 1000);

  // Step 1: login
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox").first().fill(PHONE_NUMBER);
  await page.getByRole("button", { name: "Request OTP" }).click();
  await page
    .locator("input[aria-label='OTP digit 1']")
    .waitFor({ state: "visible", timeout: 30000 });
  for (let i = 0; i < STATIC_OTP.length; i++) {
    await page.locator(`input[aria-label='OTP digit ${i + 1}']`).fill(STATIC_OTP[i]);
  }
  await expect(page).toHaveURL(/\/Home/, { timeout: 30000 });
  console.log("Logged in, on /Home");

  // Step 2: pick the 5th survey card
  await page.waitForLoadState("networkidle").catch(() => {});
  const cards = page.getByRole("button", { name: /Start Survey/i });
  // Feed can be stale right after login: reload Home a few times before giving up.
  for (let attempt = 1; attempt <= 3; attempt++) {
    const caughtUp = await page.getByText(/All caught up/i).isVisible({ timeout: 3000 }).catch(() => false);
    const hasCards = await cards.first().isVisible({ timeout: 3000 }).catch(() => false);
    if (hasCards || !caughtUp) break;
    if (attempt === 3) {
      throw new Error("Home shows 'All caught up' after 3 reloads: no surveys available to answer today.");
    }
    console.log(`Home still empty, reloading (${attempt}/3)...`);
    await page.waitForTimeout(3000);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await expect(cards.nth(SURVEY_INDEX), "fewer than 5 survey cards on /Home").toBeVisible({
    timeout: 30000,
  });
  const card = cards.nth(SURVEY_INDEX);
  await card.click();
  await page.waitForURL(/\/(normal-survey-preview|survey-screen)/, { timeout: 30000 });
  console.log(`Opened survey #5: ${page.url()}`);

  // Step 3: start the survey (consent checkbox first if shown)
  await page.waitForLoadState("networkidle").catch(() => {});
  const alreadyDone = page.getByText(/already completed this survey/i);
  if (await alreadyDone.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error(
      `Survey #5 (${page.url()}) is already completed for this account; not answering a different survey.`
    );
  }
  const consent = page.locator("input[type=checkbox]").first();
  if (await consent.isVisible({ timeout: 2000 }).catch(() => false)) {
    await consent.check({ force: true });
  }
  const startBtn = page.getByRole("button", { name: /Start Survey/i });
  if (await startBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await startBtn.click({ force: true });
  }

  // Cloudflare "Quick security check" must be cleared by a person in a headed browser
  const check = page.getByText(/Quick security check/i);
  for (let i = 0; i < 150 && (await check.isVisible().catch(() => false)); i++) {
    await page.waitForTimeout(2000);
  }
  if (!/survey-screen/.test(page.url())) {
    const again = page.getByRole("button", { name: /Start Survey/i });
    if (await again.isVisible().catch(() => false)) await again.click({ force: true });
  }
  await expect(page).toHaveURL(/survey-screen/, { timeout: 60000 });

  // Step 4: answer every question until the finish screen
  const answers = [];
  for (let step = 1; step <= 60; step++) {
    await page.waitForTimeout(1500);
    const finished = await page
      .getByText(/thank you|completed|reward credited/i)
      .first()
      .isVisible()
      .catch(() => false);
    if (finished) break;

    const kind = await answerCurrentQuestion(page);
    answers.push(kind);
    const next = page
      .getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i })
      .first();
    await expect(next, `no Next/Submit button at step ${step}`).toBeVisible();
    await next.click({ force: true });
  }

  console.log(`Answered ${answers.length} questions: ${answers.join(", ")}`);
  expect(answers.length, "survey #5 had no questions").toBeGreaterThan(0);
});
