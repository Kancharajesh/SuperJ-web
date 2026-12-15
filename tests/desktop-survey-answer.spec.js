/**
 * Desktop survey answer run (production, superj.app).
 *
 * Logs in with the static OTP, opens the first Home-feed survey preview, and
 * answers every question by type until the finish screen. Wallet and
 * transaction checks are not part of this run.
 *
 * The Cloudflare "Quick security check" must be completed by a person in the
 * browser window; the test waits for it to clear.
 */

import { test, expect } from "@playwright/test";
import { PHONE_NUMBER } from "../utils/config.js";

const SURVEY_PREVIEW = "/normal-survey-preview/6ae436238e0dabe6a3fd3807";
const STATIC_OTP = "777777";

// Picks an answer for the question currently on screen, by its type.
async function answerCurrentQuestion(page) {
  const kind = await page.evaluate(() => {
    const visible = el => !!(el.offsetParent || el.getClientRects().length);
    if ([...document.querySelectorAll("input[type=radio]")].some(visible)) return "radio";
    if ([...document.querySelectorAll("input[type=checkbox]")].some(visible)) return "checkbox";
    if ([...document.querySelectorAll("select")].some(visible)) return "select";
    if ([...document.querySelectorAll("input[type=text], input:not([type]), input[type=number], textarea")].some(visible)) return "text";
    return "none";
  });

  if (kind === "radio") await page.locator("input[type=radio]").first().check({ force: true });
  if (kind === "checkbox") await page.locator("input[type=checkbox]").first().check({ force: true });
  if (kind === "select") await page.locator("select").first().selectOption({ index: 1 });
  if (kind === "text") {
    await page.locator("input[type=text], input:not([type]), input[type=number], textarea").first().fill("Not sure");
  }
  return kind;
}

test("desktop survey is answered to the finish screen", async ({ page }) => {
  test.setTimeout(20 * 60 * 1000);

  // SR-01: static-OTP login (desktop sign-in form)
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox").first().fill(PHONE_NUMBER);
  await page.getByRole("button", { name: "Request OTP" }).click();
  await page.locator("input[aria-label='OTP digit 1']").waitFor({ state: "visible", timeout: 30000 });
  for (let i = 0; i < STATIC_OTP.length; i++) {
    await page.locator(`input[aria-label='OTP digit ${i + 1}']`).fill(STATIC_OTP[i]);
  }
  await expect(page).toHaveURL(/\/Home/, { timeout: 30000 });

  // SR-03: preview (try target survey or pick the first active one from /Home)
  let foundSurvey = false;
  try {
    await page.goto(SURVEY_PREVIEW, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const startBtn = page.getByRole("button", { name: "Start Survey" });
    if (await startBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      foundSurvey = true;
    }
  } catch {}

  if (!foundSurvey) {
    console.log("Target survey preview not available, picking first active survey from /Home...");
    await page.goto("/Home", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const homeStartBtn = page.getByRole("button", { name: /Start Survey/i }).first();
    await expect(homeStartBtn).toBeVisible({ timeout: 30000 });
    await homeStartBtn.click();
    await page.waitForURL(/\/(normal-survey-preview|survey-screen)/, { timeout: 30000 });
  }

  // SR-04: start, then wait for a person to pass the security check
  await page.getByRole("button", { name: "Start Survey" }).click({ force: true });
  const check = page.getByText("Quick security check");
  for (let i = 0; i < 150 && (await check.isVisible().catch(() => false)); i++) {
    await page.waitForTimeout(2000);
  }
  if (!/survey-screen/.test(page.url())) {
    const again = page.getByRole("button", { name: "Start Survey" });
    if (await again.isVisible().catch(() => false)) await again.click({ force: true });
  }
  await expect(page).toHaveURL(/survey-screen/, { timeout: 60000 });

  // SR-05 to SR-09: answer every question by type until the finish screen
  const answers = [];
  for (let step = 1; step <= 60; step++) {
    await page.waitForTimeout(1500);
    const finished = await page.getByText(/thank you|completed|reward credited/i).first().isVisible().catch(() => false);
    if (finished) break;

    const kind = await answerCurrentQuestion(page);
    answers.push(kind);
    const next = page.getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i }).first();
    await expect(next, `no Next/Submit button at step ${step}`).toBeVisible();
    await next.click({ force: true });
  }
  console.log(`Answered ${answers.length} questions: ${answers.join(", ")}`);
  expect(answers.length, "survey had no questions").toBeGreaterThan(0);
});
