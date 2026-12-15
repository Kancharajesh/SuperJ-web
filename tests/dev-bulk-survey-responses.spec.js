/**
 * DEV Bulk Survey Responses — FIXED
 *
 * Submits 10 responses for each of the 10 target surveys on dev.superj.app.
 *
 * Confirmed dev login flow:
 *   1. /Login page has input[aria-label="phone-number-input"] (type=tel)
 *   2. "Continue" button (type=submit)
 *   3. OTP screen: input[aria-label="Enter the 6 digit code"] or digit inputs
 *   4. Static OTP: 711711
 *
 * Usage:
 *   npx playwright test tests/dev-bulk-survey-responses.spec.js --project=desktop-chrome --headed
 *   npx playwright test tests/dev-bulk-survey-responses.spec.js --project=desktop-chrome
 */

import { test, expect } from "@playwright/test";

const DEV_BASE = "https://dev.superj.app";
const STATIC_OTP = "711711";
const RESPONSES_PER_SURVEY = 10;

const SURVEY_IDS = [
  "6adf0e9e354b480cce8da2ac",
  "6adef5df07c732b5f2734f24",
  "6adef21a07c732b5f2734f09",
  "6adafcf877edccbe44bc28c3",
  "6adaf23377edccbe44bc2886",
  "6adaf0be77edccbe44bc2877",
  "6ad1f4e8eeca092f61e30fd4",
  "6acf6448a5422a7486fafcd4",
  "6acf5de0a5422a7486fafcb8",
  "6ac8d37e8e970ec95bf4d491",
];

/** Random 10-digit Indian mobile number */
function randomPhone() {
  const prefixes = ["7", "8", "9", "6"];
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  const rest = Math.floor(Math.random() * 1_000_000_000)
    .toString()
    .padStart(9, "0");
  return p + rest;
}

/** Detect and answer the current question */
async function answerCurrentQuestion(page) {
  const kind = await page.evaluate(() => {
    const isVisible = (el) => {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        (el.offsetWidth > 0 || el.offsetHeight > 0)
      );
    };

    if ([...document.querySelectorAll("input[type=radio]")].some(isVisible))
      return "radio";
    if ([...document.querySelectorAll("input[type=checkbox]")].some(isVisible))
      return "checkbox";
    if ([...document.querySelectorAll("select")].some(isVisible))
      return "select";
    if (
      [
        ...document.querySelectorAll(
          'input[type=text], input[type=number], input:not([type]), textarea'
        ),
      ].some(isVisible)
    )
      return "text";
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
    const pool = ["Good", "Yes", "Monthly", "Bangalore", "Often", "Satisfied"];
    const ans = pool[Math.floor(Math.random() * pool.length)];
    await page
      .locator('input[type=text], input[type=number], input:not([type]), textarea')
      .first()
      .fill(ans);
  }

  return kind;
}

/** Login on dev.superj.app — confirmed flow from debug run */
async function loginDev(page, phone) {
  // Go directly to Login (skips landing page entirely)
  await page.goto(`${DEV_BASE}/Login`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  // ── Phone number ──────────────────────────────────────────────────────────
  // The Login page has: input[aria-label="phone-number-input"] (type=tel)
  const phoneInput = page.locator('input[aria-label="phone-number-input"]');
  await phoneInput.waitFor({ state: "visible", timeout: 10000 });
  await phoneInput.fill(phone);

  // "Continue" submit button
  await page.getByRole("button", { name: "Continue" }).click({ force: true });

  // ── OTP ───────────────────────────────────────────────────────────────────
  await page.waitForTimeout(2500);

  // Try: single 6-digit input
  const otpSingle = page.locator(
    'input[aria-label="Enter the 6 digit code"], input[placeholder*="OTP"], input[placeholder*="otp"], input[placeholder*="code"]'
  ).first();
  // Try: individual digit inputs
  const otpDigit1 = page.locator("input[aria-label='OTP digit 1']");
  // Try: maxlength=6 input (another common pattern)
  const otpMax6 = page.locator("input[maxlength='6']").first();

  const hasSingle = await otpSingle.isVisible({ timeout: 6000 }).catch(() => false);
  const hasDigits = await otpDigit1.isVisible({ timeout: 3000 }).catch(() => false);
  const hasMax6   = await otpMax6.isVisible({ timeout: 3000 }).catch(() => false);

  if (hasDigits) {
    // Individual digit boxes
    for (let i = 0; i < STATIC_OTP.length; i++) {
      await page
        .locator(`input[aria-label='OTP digit ${i + 1}']`)
        .fill(STATIC_OTP[i]);
    }
  } else if (hasSingle) {
    await otpSingle.fill(STATIC_OTP);
    await otpSingle.press("Enter").catch(() => {});
  } else if (hasMax6) {
    await otpMax6.fill(STATIC_OTP);
    await otpMax6.press("Enter").catch(() => {});
  } else {
    // Dump what we see and try brute-force
    const info = await page.evaluate(() =>
      [...document.querySelectorAll("input")].map((el) => ({
        type: el.type,
        placeholder: el.placeholder,
        ariaLabel: el.getAttribute("aria-label"),
        maxlength: el.getAttribute("maxlength"),
        visible: !!(el.offsetWidth || el.offsetHeight),
        value: el.value,
      }))
    );
    console.log("    ⚠️  OTP inputs found:", JSON.stringify(info));

    // Try any visible input that isn't the phone
    for (const inp of info) {
      if (!inp.visible) continue;
      if (["checkbox", "radio", "hidden", "submit", "button"].includes(inp.type)) continue;
      if (inp.value === phone) continue;
      // Find and fill it
      const loc = page
        .locator(`input[aria-label="${inp.ariaLabel || ""}"]`)
        .or(page.locator(`input[placeholder="${inp.placeholder || ""}"]`))
        .first();
      if (await loc.isVisible({ timeout: 1000 }).catch(() => false)) {
        await loc.fill(STATIC_OTP);
        await loc.press("Enter").catch(() => {});
        break;
      }
    }
  }

  // Wait for redirect to Home
  await page.waitForURL(/\/Home/, { timeout: 30000 });
}

/** Navigate to the survey and complete all questions */
async function completeSurvey(page, surveyId, runIndex) {
  const surveyUrl = `${DEV_BASE}/survey/${surveyId}`;
  console.log(`  → Run ${runIndex + 1}: ${surveyUrl}`);

  await page.goto(surveyUrl, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  // Start Survey
  const startNames = [/Start Survey/i, /Take Survey/i, /Begin/i, /Start/i];
  for (const name of startNames) {
    const btn = page.getByRole("button", { name });
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await btn.click({ force: true });
      break;
    }
  }

  // Wait out Cloudflare security check if present
  const cfCheck = page.getByText(/Quick security check/i);
  for (let i = 0; i < 20 && (await cfCheck.isVisible().catch(() => false)); i++) {
    await page.waitForTimeout(2000);
  }

  // If not on survey-screen, try starting again
  if (!/survey-screen|question/.test(page.url())) {
    for (const name of startNames) {
      const btn = page.getByRole("button", { name });
      if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await btn.click({ force: true });
        break;
      }
    }
  }

  await page.waitForTimeout(1500);

  // Answer questions loop
  const answers = [];
  for (let step = 1; step <= 60; step++) {
    await page.waitForTimeout(800);

    // Check for completion
    const finished = await page
      .getByText(/thank you|completed|reward credited|survey complete/i)
      .first()
      .isVisible()
      .catch(() => false);
    if (finished) {
      console.log(`    ✅ Completed after ${answers.length} Qs`);
      break;
    }
    if (/complete|finish|reward/.test(page.url())) {
      console.log(`    ✅ Reached completion URL`);
      break;
    }

    const kind = await answerCurrentQuestion(page);
    answers.push(kind);

    // Click Next / Submit
    const nextBtn = page
      .getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i })
      .first();
    if (await nextBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
    } else {
      // Fallback: last visible button
      const anyBtn = page
        .locator("button:not(:has-text('Back')):not(:has-text('Cancel'))")
        .last();
      if (await anyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await anyBtn.click({ force: true });
      }
    }
  }

  if (answers.length === 0) {
    console.log(`    ⚠️  No questions answered (survey ${surveyId} run ${runIndex + 1})`);
  }

  return answers.length;
}

// ─── TESTS ───────────────────────────────────────────────────────────────────

test.describe("DEV: Bulk Survey Responses", () => {
  test.setTimeout(60 * 60 * 1000); // 60 min total

  for (const surveyId of SURVEY_IDS) {
    test(`10 responses › survey ${surveyId}`, async ({ browser }) => {
      let successCount = 0;

      for (let run = 0; run < RESPONSES_PER_SURVEY; run++) {
        const phone = randomPhone();
        console.log(
          `\n📋 Survey ${surveyId} | Run ${run + 1}/${RESPONSES_PER_SURVEY} | Phone: ${phone}`
        );

        const context = await browser.newContext({
          userAgent:
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        });
        const page = await context.newPage();

        try {
          await loginDev(page, phone);
          console.log(`  ✅ Logged in as ${phone}`);

          const qCount = await completeSurvey(page, surveyId, run);
          successCount++;
          console.log(`  ✅ Run ${run + 1} done (${qCount} questions)`);
        } catch (err) {
          console.error(`  ❌ Run ${run + 1} failed: ${err.message.split("\n")[0]}`);
        } finally {
          await context.close();
        }

        await new Promise((r) => setTimeout(r, 1000));
      }

      console.log(
        `\n📊 Survey ${surveyId}: ${successCount}/${RESPONSES_PER_SURVEY} successful`
      );
      expect(successCount, "Expected ≥ 8 successful responses").toBeGreaterThanOrEqual(8);
    });
  }
});
