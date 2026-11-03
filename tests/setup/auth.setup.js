import fs from "fs";
import { test as setup, devices } from "@playwright/test";
import { WelcomePage } from "../../pages/WelcomePage.js";
import { Mobile_login } from "../../pages/Mobile_login.js";
import { PHONE_NUMBER, OTP_CODES } from "../../utils/config.js";
import { DESKTOP_STATE, MOBILE_STATE } from "../../utils/ui.js";

// Logs in once per layout and saves the session, so tests/site reuses it
// instead of requesting a fresh OTP per test (see workers: 1 in the config).
// A saved session keeps working after later logins on the same number.

// A saved session counts as valid only if /Home actually stays on /Home and
// the sign-in form is not shown. An expired session redirects to "/" (the
// sign-in page), which the old check (`!url.includes("/auth")`) accepted as
// valid, so the whole suite then ran logged out.
async function sessionIsValid(browser, device, statePath) {
  if (!fs.existsSync(statePath)) return false;
  const context = await browser.newContext({ ...devices[device], storageState: statePath });
  try {
    const page = await context.newPage();
    await page.goto("https://superj.app/Home", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    const onHome = /\/Home/.test(new URL(page.url()).pathname);
    const signInShown = await page.getByRole("button", { name: "Request OTP" })
      .or(page.getByRole("button", { name: /Start Now/i }))
      .first().isVisible().catch(() => false);
    return onHome && !signInShown;
  } catch (err) {
    console.log(`Saved ${device} session check failed:`, err.message);
    return false;
  } finally {
    await context.close();
  }
}

setup("log in on desktop", async ({ browser }) => {
  if (await sessionIsValid(browser, "Desktop Chrome", DESKTOP_STATE)) {
    console.log("✅ Reusing valid desktop session from", DESKTOP_STATE);
    return;
  }
  console.log("Saved desktop session missing or expired, logging in...");

  const context = await browser.newContext({ ...devices["Desktop Chrome"] });
  const page = await context.newPage();
  const welcome = new WelcomePage(page);
  await welcome.launchTheBrowser();
  await welcome.loginToApplication(PHONE_NUMBER, OTP_CODES);
  await welcome.verifyUserLoggedIn();
  await context.storageState({ path: DESKTOP_STATE });
  await context.close();
});

setup("log in on mobile", async ({ browser }) => {
  if (await sessionIsValid(browser, "Pixel 5", MOBILE_STATE)) {
    console.log("✅ Reusing valid mobile session from", MOBILE_STATE);
    return;
  }
  console.log("Saved mobile session missing or expired, logging in...");

  const context = await browser.newContext({ ...devices["Pixel 5"] });
  const page = await context.newPage();
  const mobile = new Mobile_login(page);
  await mobile.launchApplication();
  await mobile.login(PHONE_NUMBER, OTP_CODES);
  await mobile.verifyUserLoggedIn();
  await context.storageState({ path: MOBILE_STATE });
  await context.close();
});

