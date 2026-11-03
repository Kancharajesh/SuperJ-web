/**
 * Mobile survey reward flow (production, superj.app).
 *
 * Logs in with the static OTP, records the wallet and transaction baseline,
 * answers the first survey by question type, then checks that the reward is
 * credited and recorded. Cases are listed in SURVEY_REWARD_TEST_CASES.md.
 *
 * The Cloudflare "Quick security check" must be completed by a person in the
 * browser window; the test waits for it to clear.
 */

import { test, expect } from "@playwright/test";
import { PHONE_NUMBER } from "../utils/config.js";

const SURVEY_PREVIEW = "/normal-survey-preview/6addf3bc91b1667675332092";
const SURVEY_TITLE = "Would You Pay More for a Verified Bike?";
const STATIC_OTP = "777777";

// Reads the wallet balance number from the rewards page text ("Wallet balance ... ₹ 464").
async function readWalletBalance(page) {
  await page.goto("/rewards", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const text = await page.locator("body").innerText();
  const match = text.match(/Wallet balance[\s\S]*?₹\s*([\d,]+)/);
  expect(match, "wallet balance not found on /rewards").not.toBeNull();
  return Number(match[1].replace(/,/g, ""));
}

async function readTransactions(page) {
  await page.goto("/transaction-history", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  return page.locator("body").innerText();
}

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

test("survey reward is credited to the wallet and recorded in transactions", async ({ page }) => {
  test.setTimeout(15 * 60 * 1000);

  // SR-01: static-OTP login
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  await page.locator("//button[normalize-space()='Start Now']").click({ force: true });
  await page.locator("//input[@placeholder='Phone number']").fill(PHONE_NUMBER);
  const continueBtn = page.locator("//button[normalize-space()='Continue']");
  await continueBtn.scrollIntoViewIfNeeded();
  await continueBtn.click({ force: true });
  await page.getByLabel("Enter the 6 digit code").fill(STATIC_OTP);
  await expect(page).toHaveURL(/\/Home/, { timeout: 30000 });

  // SR-02: baseline
  const before = await readWalletBalance(page);
  const transactionsBefore = await readTransactions(page);
  expect(transactionsBefore).not.toContain(SURVEY_TITLE);

  // SR-03: preview
  await page.goto(SURVEY_PREVIEW, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.getByText(SURVEY_TITLE)).toBeVisible();
  await expect(page.getByText(/₹\s*6 CASH REWARD/i)).toBeVisible();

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
  for (let step = 1; step <= 40; step++) {
    await page.waitForTimeout(1500);
    const finished = await page.getByText(/thank you|completed|reward credited/i).first().isVisible().catch(() => false);
    if (finished) break;

    const kind = await answerCurrentQuestion(page);
    answers.push(kind);
    const next = page.getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i }).first();
    await expect(next, `no Next/Submit button at step ${step}`).toBeVisible();
    await next.click({ force: true });
  }
  expect(answers.length, "survey had no questions").toBeGreaterThan(0);

  // SR-10: wallet credited (poll up to 2 minutes)
  let after = before;
  for (let i = 0; i < 12 && after < before + 6; i++) {
    await page.waitForTimeout(10000);
    after = await readWalletBalance(page);
  }
  expect(after - before, "wallet did not increase by the ₹6 reward").toBe(6);

  // SR-11: transaction recorded
  const transactionsAfter = await readTransactions(page);
  expect(transactionsAfter).toContain(SURVEY_TITLE);
});
