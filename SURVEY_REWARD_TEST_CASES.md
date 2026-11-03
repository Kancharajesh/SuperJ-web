# Survey reward flow: test cases

Updated: 3 November 2026. The following cases supersede the legacy cases later in this file. They specify manual checks; they do not imply the existing automated scripts implement these checks or that every case has passed.

## Current execution requirements

- Reuse the existing Chrome session and SuperJ tab; do not create tabs or windows.
- Use the authorized test account ending **2049** and sample answers. Keep the profile unchanged unless explicitly authorized.
- Complete the desktop attempt first, including reward and wallet verification where possible. Log out and verify sign-in appears. Then switch to mobile view, log in again, and test a different survey. Do not switch viewport halfway through a survey and count it as two completed flows.
- Use the existing desktop dimensions and mobile viewport **390 × 844**. Mobile-view testing does not verify physical devices or native apps.
- Each day, choose an unfinished eligible survey from the current feed. Record its title, observed URL, question count, and advertised reward. Do not assume yesterday's survey remains eligible.
- Record wallet and transaction baselines separately for each run. Avoid concurrent activity on the account while comparing balances.
- Request a fresh OTP, wait five seconds, retrieve it through the configured API for the authorized number, and check that its timestamp follows the request. Respect the project's three-login-per-ten-minute limit and server cooldowns. Do not store OTPs or signing credentials in reports.
- Record location verification, daily limits, or other required checks as **Blocked** when they prevent progress. Do not bypass them or change the profile to clear them without approval.
- Cash-out, gift-card redemption, sharing, and referrals are outside this flow.

## Current test cases

Run applicable cases separately on desktop and mobile, with independent results.

| ID | Priority | Scenario | Steps | Expected result |
|---|---|---|---|---|
| FLOW-01 | High | Full desktop flow | Sign in if required; record wallet and transaction baseline; choose an eligible survey; answer all applicable questions; submit; verify reward, wallet, and history. | One confirmed completion; promised reward matches credit; wallet increases by that exact amount; matching transaction is present. Record any failure at its actual step. |
| FLOW-02 | High | Separate mobile flow | Finish or record the desktop attempt; log out; verify sign-in; set mobile viewport; log in afresh; record baseline; complete a different eligible survey; verify credit and history. | Mobile starts from a signed-out state. All mobile survey steps run without switching view. Successful completion receives the correct reward. |
| AUTH-01 | High | Valid phone | Enter the authorized number; verify digits after formatting; select Request OTP on desktop or Continue on mobile. | OTP screen opens for the intended number. Display spaces do not alter the submitted number. |
| AUTH-02 | High | Empty or invalid phone | Try an empty value and an invalid-length value. | Clear validation prevents requesting an OTP. |
| AUTH-03 | High | Fresh OTP API response | Record request time; request code; wait five seconds; retrieve code and check HTTP status, format, and timestamp. | A fresh code for this number is available. Stale or missing codes are not used. |
| AUTH-04 | High | OTP verification | Enter the fresh code in desktop's six digit boxes or mobile's single code field. | Login succeeds and opens the next valid account screen. Required onboarding is reported separately from an existing-account Home flow. |
| AUTH-05 | High | Incorrect OTP | Enter one incorrect code within permitted attempt limits. | Validation appears; no authenticated session is established. |
| AUTH-06 | Medium | Resend cooldown | Inspect countdown; request a replacement only after cooldown. | Resend is unavailable during cooldown; replacement code is fresh. |
| AUTH-07 | High | OTP service failure | In a controlled environment, simulate timeout, an HTTP error, or a response without a fresh code. | Login remains incomplete; error is reported; no stale or fabricated code is entered. |
| AUTH-08 | High | Logout | Open Profile; choose Logout; confirm; inspect the next screen. | Sign-in or welcome appears. Fresh login is required for the subsequent mobile session. |
| AUTH-09 | High | Location mismatch | Observe an existing mismatch prompt without altering the profile. | Prompt explains the mismatch. If verification is required, record Blocked and obtain approval before a profile update. Do not count it as a completed survey. |
| SUR-01 | High | Eligible survey selection | Pick an unfinished survey from today's feed and record its identity. | Survey can be opened; if none is eligible, report Blocked. Do not use a completed survey as a new completion. |
| SUR-02 | High | Reward consistency | Compare the same survey's home card, preview, and completion credit in one run. | All amounts agree for the same account and eligibility conditions. Record each observed amount if they differ. |
| SUR-03 | High | Survey start | Inspect title, reward, estimated time, and consent; start after required checks are satisfied. | First applicable question opens; opening the preview alone does not count as completion. |
| SUR-04 | High | Single choice | Select an option; verify state; select another; press Next. | Exactly one option stays selected; final selection is retained and navigation succeeds. |
| SUR-05 | High | Multiple choices | Select two options; verify each; deselect one; press Next. | Selection and deselection register. Remaining answers are retained. Include the chai occupation question as a regression case. |
| SUR-06 | High | Required-answer validation | Press Next without answering a required question; then answer and retry. | First attempt is rejected; valid answer clears validation and allows progress without losing prior answers. |
| SUR-07 | High | Text entry | Type meaningful sample text; confirm field value and character count; continue. | Text is accepted and retained. Include keyboard entry to verify that input registers. |
| SUR-08 | Medium | Text limit | Where a maximum is displayed, enter text at the limit and attempt one additional character. | Extra input is prevented or clearly rejected; count remains accurate. Mark Not applicable if no limit is specified. |
| SUR-09 | High | Numeric rating | Select a labeled rating, verify state, and continue. | Intended rating is recorded on the correct question, including when an earlier scale has identical numeric buttons. |
| SUR-10 | Medium | Dropdown | Where present, choose a valid listed value and continue. | Placeholder is not accepted as an answer; selected value persists. Otherwise mark Not applicable. |
| SUR-11 | High | Attention instruction | Read the instruction and choose the requested answer, such as Guitar. | Correct instructed response is accepted. Do not choose options merely by position. |
| SUR-12 | Medium | Back navigation and edits | Answer, advance, return with Previous, change answer, and advance again. | Previous answer appears; changes persist; questions are not skipped or duplicated. |
| SUR-13 | Medium | Conditional routing | Follow a known answer route in a survey with branching. | Applicable questions appear in order; skipped questions are not required. Record tested route; otherwise mark Not applicable. |
| SUR-14 | High | Final submission | Complete all applicable questions and submit once. | Genuine completion confirmation appears. Reaching the last question or clicking Next alone is insufficient. |
| SUR-15 | High | Completed survey re-entry | After confirmed completion, revisit through supported navigation. | Another completion and duplicate reward are prevented. A Continue label alone is not proof that this works. |
| SUR-16 | High | Daily limit | At the daily limit, attempt to start once. | Clear limit message; no new completion or reward. Record Blocked and stop that run. |
| SUR-17 | Medium | Mobile controls | During the separate mobile run, inspect choices, keyboard entry, scrolling, Previous, and Next. | Active question and controls remain usable without switching to desktop. |
| WAL-01 | High | Baseline | Read wallet and transaction history before each survey. | Independent baseline is recorded for each view and survey. |
| WAL-02 | High | Completion credit | Read credited amount after confirmed submission. | Matches promised reward. Onboarding credit is distinguished from survey credit. |
| WAL-03 | High | Exact balance increase | Open wallet; compare against this run's baseline; allow up to two minutes for delayed posting and record the delay. | Balance equals baseline plus this survey reward; no unexplained extra credit. Do not resubmit to trigger credit. |
| WAL-04 | High | Transaction history | Compare entries before and after completion. | New survey entry has matching title, reward, and date; distinguish earlier entries with similar titles. |
| WAL-05 | High | No duplicate reward | Refresh wallet after credit; revisit completion only through supported navigation. | Balance does not increase again for the same completion. |
| WAL-06 | High | Blocked attempt has no reward | Compare balance around an unanswered-question, location, or daily-limit block, where accessible. | No survey completion reward is added for the blocked attempt. |
| WAL-07 | Medium | Cash-out minimum consistency | Record minimum on desktop and again during the separate mobile run for the same account. Do not redeem. | Values agree for the same eligibility conditions, or any intentional difference is explained. Do not hardcode a threshold. |
| WAL-08 | Medium | Gift-card list unchanged | Compare list before and after an ordinary cash-reward survey without redeeming. | No gift card is incorrectly created by cash credit alone. Mark Not applicable for explicitly promised gift-card rewards. |

## Sample answers: What Skill Will You Learn Next?

Use only if unfinished and available for the authorized account; otherwise document a different survey's sample answers.

| Question | Sample answer |
|---|---|
| Skill | Data analysis with Excel |
| Barrier | Don't know where to start |
| Reason | Career growth |
| Learning method | Online courses |
| Instruction check | Guitar |
| Weekly time | 1–3 hours |
| Budget | Under ₹500 |
| Importance | 4 of 5 |
| Likelihood within six months | 8 of 10 |

## Observed results

These findings apply to the stated runs only. Other cases above are unexecuted unless separately recorded.

| Date | Flow | Actual result |
|---|---|---|
| 3 Nov 2026 | Desktop chai survey | Blocked at question 1 of 10: sample occupation selection via text and checkbox did not register; Next showed required-answer validation. |
| 3 Nov 2026 | Chai reward display | Home card ₹3; preview ₹1. Completion credit not reached in that attempt. |
| 3 Nov 2026 | Desktop logout → mobile login | Logout returned to sign-in; a fresh API OTP after the five-second wait completed mobile login. |
| 3 Nov 2026 | Mobile location check | Detected Hyderabad differed from the profile city. User requested leaving profile unchanged. Mobile submission and reward checks were blocked. |
| 3 Nov 2026 | Desktop skills survey | All 9 questions completed with sample answers. ₹2 credit confirmed; wallet verified at ₹14 against the earlier ₹12 baseline. |
| 2 Nov 2026 | Separate desktop and mobile runs | Shopping-personality desktop survey and AI-advertisement survey after fresh mobile login each credited ₹1; final wallet ₹8. |
| 2 Nov 2026 | Wallet minimum | Desktop ₹250 versus mobile ₹100 for the same account. Requires regression verification. |

Evidence: [3 November flow report](artifacts/flow-test-2026-11-03/report.md), [mobile validation screenshot](artifacts/flow-test-2026-11-03/mobile-location-block.png).

## Result record template

Record case ID, date/time in IST, view and dimensions, masked account, survey title and observed URL, steps, expected result, actual result, Pass/Fail/Blocked/Not applicable, reward promised/credited, wallet before/after, and evidence link. Never mark an unexecuted case as passed.

## Legacy cases and script limitations

The material below describes the older scripts `tests/desktop-survey-answer.spec.js` and `tests/mobile-survey-reward.spec.js`. Their static OTP assumptions, fixed surveys, first-option answering, and fixed reward checks do not implement the current specification above. Use the cases above as the current execution procedure. Updating those automated scripts is separate work.
