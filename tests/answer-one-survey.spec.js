import { test, expect } from "@playwright/test";

const DEV_BASE = "https://dev.superj.app";
const STATIC_OTP = "711711";
const SURVEY_ID = "6adf0e9e354b480cce8da2ac";

function randomPhone() {
  const prefixes = ["7", "8", "9", "6"];
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  const rest = Math.floor(Math.random() * 1_000_000_000)
    .toString()
    .padStart(9, "0");
  return p + rest;
}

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

    if ([...document.querySelectorAll("input[type=radio]")].some(isVisible)) return "radio";
    if ([...document.querySelectorAll("input[type=checkbox]")].some(isVisible)) return "checkbox";
    if ([...document.querySelectorAll("select")].some(isVisible)) return "select";
    if ([...document.querySelectorAll('input[type=text], input[type=number], input:not([type]), textarea')].some(isVisible)) return "text";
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
    await page.locator('input[type=text], input[type=number], input:not([type]), textarea').first().fill(ans);
  }

  return kind;
}

test("Login and answer one survey on DEV", async ({ page }) => {
  test.setTimeout(5 * 60 * 1000); // 5 minutes

  const phone = randomPhone();
  console.log(`\n📱 Logging in to ${DEV_BASE} with phone: ${phone}`);

  // Step 1: Login
  await page.goto(`${DEV_BASE}/Login`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  const phoneInput = page.locator('input[aria-label="phone-number-input"]');
  await phoneInput.waitFor({ state: "visible", timeout: 15000 });
  await phoneInput.fill(phone);

  await page.getByRole("button", { name: "Continue" }).click({ force: true });
  console.log("   Submitted phone number, waiting for OTP...");
  await page.waitForTimeout(2500);

  // Step 2: Fill OTP
  const otpDigit1 = page.locator("input[aria-label='OTP digit 1']");
  const otpSingle = page.locator('input[aria-label="Enter the 6 digit code"], input[placeholder*="OTP"], input[placeholder*="otp"]').first();
  const otpMax6 = page.locator("input[maxlength='6']").first();

  if (await otpDigit1.isVisible({ timeout: 5000 }).catch(() => false)) {
    for (let i = 0; i < STATIC_OTP.length; i++) {
      await page.locator(`input[aria-label='OTP digit ${i + 1}']`).fill(STATIC_OTP[i]);
    }
  } else if (await otpSingle.isVisible({ timeout: 3000 }).catch(() => false)) {
    await otpSingle.fill(STATIC_OTP);
    await otpSingle.press("Enter").catch(() => {});
  } else if (await otpMax6.isVisible({ timeout: 3000 }).catch(() => false)) {
    await otpMax6.fill(STATIC_OTP);
    await otpMax6.press("Enter").catch(() => {});
  } else {
    // Fallback: locate any visible input
    const inputs = page.locator("input:visible");
    const count = await inputs.count();
    if (count > 0) {
      await inputs.first().fill(STATIC_OTP);
      await inputs.first().press("Enter").catch(() => {});
    }
  }

  // Step 3: Wait for login redirect
  console.log("   Waiting for login redirect...");
  await page.waitForURL(/\/Home/i, { timeout: 30000 });
  console.log("✅ Logged in successfully!\n");

  // Step 4: Navigate to survey
  const surveyUrl = `${DEV_BASE}/survey/${SURVEY_ID}`;
  console.log(`📋 Navigating to survey: ${surveyUrl}`);
  await page.goto(surveyUrl, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  // Click Start Survey
  const startNames = [/Start Survey/i, /Take Survey/i, /Begin/i, /Start/i];
  for (const name of startNames) {
    const btn = page.getByRole("button", { name });
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log(`   Clicking "${name}" button...`);
      await btn.click({ force: true });
      break;
    }
  }

  // If a security check dialog appears, wait for clearance
  const cfCheck = page.getByText(/Quick security check/i);
  for (let i = 0; i < 30 && (await cfCheck.isVisible().catch(() => false)); i++) {
    console.log("   Waiting for security check to clear...");
    await page.waitForTimeout(2000);
  }

  // If still on start screen, try clicking Start again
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

  // Step 5: Answer survey questions
  console.log("📝 Answering survey questions...");
  const answeredTypes = [];

  for (let step = 1; step <= 60; step++) {
    await page.waitForTimeout(1000);

    // Check if finished
    const finished = await page
      .getByText(/thank you|completed|reward credited|survey complete/i)
      .first()
      .isVisible()
      .catch(() => false);

    if (finished || /complete|finish|reward/.test(page.url())) {
      console.log(`\n🎉 Survey completed successfully! (Total questions answered: ${answeredTypes.length})`);
      break;
    }

    const kind = await answerCurrentQuestion(page);
    answeredTypes.push(kind);
    process.stdout.write(`   Q${step}: answered (${kind})\n`);

    // Click Next / Continue / Submit
    const nextBtn = page
      .getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i })
      .first();

    if (await nextBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
    } else {
      const anyBtn = page
        .locator("button:not(:has-text('Back')):not(:has-text('Cancel'))")
        .last();
      if (await anyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await anyBtn.click({ force: true });
      }
    }
  }

  expect(answeredTypes.length, "Expected at least 1 question answered").toBeGreaterThan(0);
});

