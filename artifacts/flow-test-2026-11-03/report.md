# SuperJ flow test — 3 November 2026

Used an existing Chrome tab. Desktop and mobile were tested sequentially, with a verified logout before a fresh mobile OTP login. Sample answers were used. No new tabs or windows were created.

## Desktop

- Starting wallet balance: ₹12. Cash-out minimum displayed: ₹250.
- Survey: Would Your Chai Cost More Before You Cut Back?
- Home card reward: ₹3. Preview reward: ₹1. These do not agree.
- Survey starts and displays question 1 of 10.
- Selecting the sample answer “I run a dhaba, tea stall, sweet shop or small food stall” by its text and by the visible checkbox did not select it.
- Next displays “Please answer the question before proceeding.”
- Result: blocked at question 1; no completion or reward verified.
- Logout successfully returned to the sign-in screen.

## Mobile view

- Viewport: 390 × 844; this is responsive browser testing, not testing on physical mobile hardware.
- Started from the signed-out welcome screen and signed in again with the authorized phone number ending 2049.
- Waited five seconds after requesting the OTP, retrieved a fresh OTP from the configured API (HTTP 200), and completed login.
- Home displays “Verification Failed”: current location does not match the claimed profile location. Detected city: Hyderabad. The existing profile observed on desktop showed Amethi.
- The user requested leaving the profile unchanged; no city update was performed.
- Result: mobile survey submission and reward verification are blocked by the location validation.

## Confirmed issues

1. Desktop multi-select answer does not register on the chai survey.
2. Desktop reward differs between the home card (₹3) and survey preview (₹1).

The location mismatch is an observed validation block; this test does not establish that the validation itself is defective.

## Follow-up: completed survey

At the user’s follow-up request, completed all 9 questions of “What Skill Will You Learn Next?” in desktop view using sample answers. Sample skill: Data analysis with Excel. Sample goal: career growth. The completion screen confirmed ₹2 credited; wallet verification showed ₹14, up from the earlier ₹12 baseline. The profile was not changed. The earlier desktop chai selection failure and mobile location validation block remain separate findings.
