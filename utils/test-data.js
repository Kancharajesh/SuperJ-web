const fs = require("fs");
const path = require("path");

// Stored test data: mobile numbers to log in with and the onboarding details
// used for each one. Both files live in test-data/ at the project root.
const DATA_DIR = path.join(__dirname, "..", "test-data");
const NUMBERS_FILE = path.join(DATA_DIR, "mobile-numbers.json");
const ONBOARDING_FILE = path.join(DATA_DIR, "onboarding-details.json");

function readMobileNumbers() {
  return JSON.parse(fs.readFileSync(NUMBERS_FILE, "utf8")).numbers;
}

// Each run uses a number that has not been used before. The number moves to
// "used" as soon as it is picked, so a failed run cannot pick it again.
function takeUnusedMobileNumber() {
  const data = JSON.parse(fs.readFileSync(NUMBERS_FILE, "utf8"));
  const phone = data.numbers.find(n => !data.used.includes(n));
  if (!phone) {
    throw new Error("No unused mobile numbers left in test-data/mobile-numbers.json. Add more WhatsApp-enabled numbers.");
  }
  data.used.push(phone);
  fs.writeFileSync(NUMBERS_FILE, JSON.stringify(data, null, 2) + "\n");
  return phone;
}

function readOnboardingDetails(phone) {
  const all = JSON.parse(fs.readFileSync(ONBOARDING_FILE, "utf8"));
  return all[phone] || null;
}

function saveOnboardingDetails(phone, details) {
  const all = JSON.parse(fs.readFileSync(ONBOARDING_FILE, "utf8"));
  all[phone] = { ...all[phone], ...details };
  fs.writeFileSync(ONBOARDING_FILE, JSON.stringify(all, null, 2) + "\n");
}

module.exports = { readMobileNumbers, takeUnusedMobileNumber, readOnboardingDetails, saveOnboardingDetails };
