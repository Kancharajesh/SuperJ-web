/**
 * OTP API Reader
 *
 * Reads OTP from the remote API endpoint.
 * No WhatsApp automation needed!
 *
 * API: https://api.insightengine.in/wati/get-latest-otp/{phone}
 * Authentication: OTP_API_SIGN from local environment.
 */

const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ quiet: true });

const PHONE_NUMBER = process.env.OTP_API_PHONE;
const SIGN_HEADER = process.env.OTP_API_SIGN;

const apiUrl = phone => `https://api.insightengine.in/wati/get-latest-otp/${phone}`;

// Team rule: at most 3 OTP logins in any 10 minutes. Attempts are logged in
// test-data/ so the limit holds across separate test runs, not just one.
// Numbers listed under "staticOtp" in mobile-numbers.json have a fixed OTP, so they are exempt.
const DATA_DIR = path.join(process.cwd(), "test-data");
const ATTEMPT_LOG = path.join(DATA_DIR, "otp-attempts.json");
const NUMBERS_FILE = path.join(DATA_DIR, "mobile-numbers.json");
const MAX_ATTEMPTS = 3;
const WINDOW_MS = 10 * 60 * 1000;

function reserveOtpAttempt(phone) {
  const staticOtp = fs.existsSync(NUMBERS_FILE)
    ? JSON.parse(fs.readFileSync(NUMBERS_FILE, "utf8")).staticOtp || []
    : [];
  if (staticOtp.includes(phone)) return;

  const now = Date.now();
  const recent = fs.existsSync(ATTEMPT_LOG)
    ? JSON.parse(fs.readFileSync(ATTEMPT_LOG, "utf8")).filter(t => now - t < WINDOW_MS)
    : [];
  if (recent.length >= MAX_ATTEMPTS) {
    const waitSec = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    throw new Error(`OTP limit reached: ${MAX_ATTEMPTS} attempts per 10 minutes. Wait ${waitSec}s.`);
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(ATTEMPT_LOG, JSON.stringify([...recent, now]));
}

/**
 * Get OTP from API
 * @param {number} timeoutMs - Max time to wait for OTP (default: 60000ms)
 * @param {string} phone - WhatsApp-enabled number in country-code format, e.g. 91XXXXXXXXXX
 * @param {number} requestedAt - Epoch ms taken before the OTP was requested; codes sent earlier are ignored
 * @returns {Promise<string>} - The OTP code
 */
async function getOTPFromAPI(timeoutMs = 60000, phone = PHONE_NUMBER, requestedAt = 0) {
  if (!phone || !SIGN_HEADER) {
    throw new Error("Configure OTP_API_PHONE (or supply a phone) and OTP_API_SIGN in your local environment.");
  }
  reserveOtpAttempt(phone);
  const API_URL = apiUrl(phone);
  console.log(`\n📱 Fetching OTP from API...`);
  console.log("   OTP endpoint configured");
  console.log(`   Timeout: ${timeoutMs / 1000}s\n`);

  const startTime = Date.now();
  const pollInterval = 2000; // Poll every 2 seconds

  return new Promise((resolve, reject) => {
    const pollOTP = async () => {
      try {
        console.log(`\n⏳ Polling for OTP... (elapsed: ${((Date.now() - startTime) / 1000).toFixed(1)}s)`);
        const response = await fetch(API_URL, {
          method: "GET",
          headers: {
            "sign": SIGN_HEADER,
            "Content-Type": "application/json"
          }
        });
        console.log(`   Response Status: ${response.status}`);
        // Handle rate limiting (429)
        if (response.status === 429) {
          console.error(`\n⚠️  Rate limited (429), waiting 5 seconds before retry...`);
          await new Promise(resolve => setTimeout(resolve, 5000));
          const elapsed = Date.now() - startTime;
          if (elapsed > timeoutMs) {
            reject(new Error(`Timeout waiting for OTP after ${timeoutMs / 1000}s`));
            return;
          }
          // Continue polling
          setTimeout(pollOTP, 2000);
          return;
        }

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();

        // Check if OTP is in response, and was sent after this login attempt started
        const sentAt = Date.parse(data.messageTimestamp);
        const isFresh = !requestedAt || !Number.isFinite(sentAt) || sentAt >= requestedAt;
        if (isFresh && (data.otp || data.code || data.message)) {
          const otp = data.otp || data.code || data.message;

          // Extract 6-digit code if needed
          const match = String(otp).match(/\b\d{6}\b/);
          if (match) {
            const extractedOTP = match[0];
            console.log("✅ OTP received");
            resolve(extractedOTP);
            return;
          }
        }

        // No OTP yet, continue polling
        const elapsed = Date.now() - startTime;
        if (elapsed > timeoutMs) {
          reject(new Error(`Timeout waiting for OTP after ${timeoutMs / 1000}s`));
          return;
        }

        const remaining = ((timeoutMs - elapsed) / 1000).toFixed(1);
        process.stdout.write(`\r⏳ Waiting... ${remaining}s remaining`);

        setTimeout(pollOTP, pollInterval);

      } catch (error) {
        console.error(`\n❌ API Error: ${error.message}`);
        reject(error);
      }
    };

    pollOTP();
  });
}

/**
 * Test the API connection
 */
async function testAPIConnection() {
  console.log("\n🔧 Testing OTP API Connection...\n");

  try {
    if (!PHONE_NUMBER || !SIGN_HEADER) {
      throw new Error("Configure OTP_API_PHONE and OTP_API_SIGN in your local environment.");
    }
    const response = await fetch(apiUrl(PHONE_NUMBER), {
      method: "GET",
      headers: {
        "sign": SIGN_HEADER,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    console.log(`✅ API Connection: OK`);
    console.log(`   Status: ${response.status}`);
    return true;
  } catch (error) {
    console.error(`❌ API Connection Failed: ${error.message}\n`);
    return false;
  }
}

module.exports = {
  getOTPFromAPI,
  testAPIConnection,
};

// Standalone test mode
if (typeof process !== "undefined" && process.argv[1]?.includes("otp-api-reader")) {
  testAPIConnection()
    .then(success => {
      if (success) {
        console.log("Ready to fetch OTP!");
      }
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error("Error:", error);
      process.exit(1);
    });
}
