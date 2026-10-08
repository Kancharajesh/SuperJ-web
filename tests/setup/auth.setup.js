import { test as setup, devices } from "@playwright/test";
import { WelcomePage } from "../../pages/WelcomePage.js";
import { Mobile_login } from "../../pages/Mobile_login.js";
import { PHONE_NUMBER, OTP_CODES } from "../../utils/config.js";
import { DESKTOP_STATE, MOBILE_STATE } from "../../utils/ui.js";

// Logs in once per layout and saves the session, so tests/site reuses it
// instead of requesting a fresh OTP per test (see workers: 1 in the config).
// A saved session keeps working after later logins on the same number.
setup("log in on desktop", async ({ browser }) => {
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
  const context = await browser.newContext({ ...devices["Pixel 5"] });
  const page = await context.newPage();
  const mobile = new Mobile_login(page);
  await mobile.launchApplication();
  await mobile.login(PHONE_NUMBER, OTP_CODES);
  await mobile.verifyUserLoggedIn();
  await context.storageState({ path: MOBILE_STATE });
  await context.close();
});
