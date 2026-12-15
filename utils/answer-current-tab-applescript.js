const { execSync } = require("child_process");

function runJS(code) {
  // Use osascript with heredoc or stdin to avoid shell escaping issues
  const res = execSync(`osascript << 'APPLESCRIPT'
tell application "Google Chrome"
  execute front window's active tab javascript "${code.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"
end tell
APPLESCRIPT`, { encoding: "utf8" });
  return res.trim();
}

async function main() {
  console.log("Checking active tab...");
  const url = execSync(`osascript -e 'tell application "Google Chrome" to get URL of active tab of front window'`, { encoding: "utf8" }).trim();
  console.log("Current Tab URL:", url);

  const stepScript = `
    (() => {
      const text = document.body.innerText || "";
      if (/thank you|completed|reward credited|survey complete/i.test(text)) {
        return "COMPLETED";
      }

      // Check current question counter
      const match = text.match(/(\\d+\\/\\d+)/);
      const qNum = match ? match[1] : "Question";

      // 1. Check for text inputs
      const textInput = document.querySelector("input[type=text], textarea, input[type=number]");
      if (textInput && (textInput.offsetWidth || textInput.offsetHeight)) {
        textInput.value = "Bangalore";
        textInput.dispatchEvent(new Event("input", { bubbles: true }));
        textInput.dispatchEvent(new Event("change", { bubbles: true }));
      } else {
        // 2. Standard radio / checkbox
        const radio = document.querySelector("input[type=radio], input[type=checkbox]");
        if (radio && (radio.offsetWidth || radio.offsetHeight)) {
          radio.click();
        } else {
          // 3. Clickable cards
          const candidates = [...document.querySelectorAll("p, span, div")].filter(el => {
            const t = el.innerText?.trim();
            if (!t || t.length > 150) return false;
            if (/previous|next|more options|home|superj|select all|select one/i.test(t)) return false;
            if (/\\d+\\/\\d+/.test(t)) return false;
            const style = window.getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
            const parent = el.closest("[style*='border'], [class*='border'], [style*='cursor'], [class*='cursor']");
            return !!parent;
          });
          if (candidates.length > 0) {
            const noneOfThese = candidates.find(c => /none of these/i.test(c.innerText));
            (noneOfThese || candidates[0]).click();
          }
        }
      }

      // Click Next
      setTimeout(() => {
        const nextBtn = [...document.querySelectorAll("button")].find(b => /^(next|continue|submit|done|finish|save)$/i.test(b.innerText.trim()));
        if (nextBtn) nextBtn.click();
      }, 300);

      return qNum;
    })()
  `.replace(/\n\s*/g, " ");

  for (let i = 1; i <= 60; i++) {
    const result = runJS(stepScript);
    console.log(`Step ${i}: ${result}`);
    if (result === "COMPLETED") {
      console.log("\n🎉 Survey successfully finished in your current window!");
      break;
    }
    await new Promise(r => setTimeout(r, 1500));
  }
}

main().catch(err => {
  console.error("Error:", err.message);
  process.exit(1);
});

