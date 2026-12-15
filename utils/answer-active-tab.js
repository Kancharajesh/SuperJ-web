const { chromium } = require("playwright");

const CDP_PORT = 9222;
const CDP_URL = `http://localhost:${CDP_PORT}`;

async function answerCurrentQuestion(page) {
  // 1. Text input / textarea
  const textInput = page.locator("input[type=text]:visible, textarea:visible, input[type=number]:visible").first();
  if (await textInput.isVisible({ timeout: 500 }).catch(() => false)) {
    const val = ["Bangalore", "28", "560001", "Good", "Often", "Yes"][Math.floor(Math.random() * 6)];
    await textInput.fill(val);
    return "text";
  }

  // 2. Standard radio / checkbox
  const radio = page.locator("input[type=radio]:visible").first();
  if (await radio.isVisible({ timeout: 500 }).catch(() => false)) {
    await radio.check({ force: true });
    return "radio";
  }
  const checkbox = page.locator("input[type=checkbox]:visible").first();
  if (await checkbox.isVisible({ timeout: 500 }).catch(() => false)) {
    await checkbox.check({ force: true });
    return "checkbox";
  }

  // 3. SuperJ styled option cards (cards containing p tags with choice text)
  const clickedCard = await page.evaluate(() => {
    const candidates = [...document.querySelectorAll("p, span, div")].filter(el => {
      const text = el.innerText?.trim();
      if (!text || text.length > 150) return false;
      if (/previous|next|more options|home|superj|select all|select one/i.test(text)) return false;
      if (/\d+\/\d+/.test(text)) return false;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
      const parent = el.closest("[style*='border'], [class*='border'], [style*='cursor'], [class*='cursor']");
      return !!parent;
    });

    if (candidates.length > 0) {
      const noneOfThese = candidates.find(c => /none of these/i.test(c.innerText));
      const target = noneOfThese || candidates[0];
      target.click();
      return target.innerText.substring(0, 40);
    }
    return null;
  });

  if (clickedCard) return `card: ${clickedCard}`;

  return "none";
}

async function run() {
  console.log(`Connecting to Chrome at ${CDP_URL}...`);
  const browser = await chromium.connectOverCDP(CDP_URL);
  const contexts = browser.contexts();
  const pages = contexts[0].pages();
  const page = pages.find(p => p.url().includes("superj.app")) || pages[0];
  console.log(`✅ Attached to active tab: ${page.url()}`);
  await page.bringToFront();

  // If on Home page, find first available survey that is not completed
  if (page.url().includes("/Home")) {
    console.log("Finding available uncompleted survey on Home...");
    const buttons = page.getByRole("button", { name: "Start Survey" });
    const count = await buttons.count();
    console.log(`Found ${count} survey cards on Home.`);

    for (let i = 0; i < count; i++) {
      await page.goto("https://superj.app/Home", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      const btn = page.getByRole("button", { name: "Start Survey" }).nth(i);
      await btn.click();
      await page.waitForTimeout(2000);
      const text = await page.locator("body").innerText();
      if (!text.includes("already completed this survey")) {
        console.log(`✅ Selected Survey #${i + 1}: ${page.url()}`);
        break;
      }
    }
  }

  // If on survey preview, accept consent and click START SURVEY
  if (page.url().includes("normal-survey-preview")) {
    console.log("📍 On survey preview page. Accepting consent...");
    const consent = page.locator("input[type='checkbox']").first();
    if (await consent.isVisible({ timeout: 2000 }).catch(() => false)) {
      await consent.check({ force: true });
    }
    const startBtn = page.getByRole("button", { name: /Start Survey/i });
    if (await startBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await startBtn.click({ force: true });
    }
  }

  // Handle Cloudflare check if displayed
  const cf = page.getByText(/Quick security check/i);
  if (await cf.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log("⚠️  Please check the Cloudflare security box in your browser...");
    for (let i = 0; i < 60 && (await cf.isVisible().catch(() => false)); i++) {
      await page.waitForTimeout(2000);
    }
  }

  // Wait for survey questions
  console.log("⏳ Waiting for survey screen...");
  await page.waitForURL(/survey-screen|question/, { timeout: 30000 }).catch(() => {});

  console.log("📝 Answering survey questions in your tab...");
  const answered = [];

  for (let step = 1; step <= 50; step++) {
    await page.waitForTimeout(1200);

    // Check completion only if not on survey-screen or if thank you screen
    if (!page.url().includes("survey-screen")) {
      const isComplete = /complete|finish|reward|thank-you|home/i.test(page.url());
      if (isComplete && step > 1) {
        console.log(`\n🎉 Survey completed! URL reached: ${page.url()}`);
        break;
      }
    }

    const hasFinishedMsg = await page
      .getByText(/thank you|completed|reward credited/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasNextBtn = await page
      .getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i })
      .first()
      .isVisible()
      .catch(() => false);

    if (hasFinishedMsg && !hasNextBtn) {
      console.log(`\n🎉 Survey completed! Total questions answered: ${answered.length}`);
      break;
    }

    // Get current question counter if visible (e.g. "1/24")
    const bodyText = await page.locator("body").innerText().catch(() => "");
    const match = bodyText.match(/(\d+\/\d+)/);
    const stepLabel = match ? match[1] : `Step ${step}`;

    const kind = await answerCurrentQuestion(page);
    answered.push(kind);
    console.log(`   Q (${stepLabel}): ${kind}`);

    // Click Next
    const nextBtn = page.getByRole("button", { name: /^(next|continue|submit|done|finish|save)$/i }).first();
    if (await nextBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextBtn.click({ force: true });
    } else {
      const anyBtn = page.locator("button:not(:has-text('Back')):not(:has-text('Cancel'))").last();
      if (await anyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await anyBtn.click({ force: true });
      }
    }
  }

  console.log(`\n✅ Finished answering survey! Total answered: ${answered.length}`);
}

run().catch(err => {
  console.error("Error:", err.message);
  process.exit(1);
});
