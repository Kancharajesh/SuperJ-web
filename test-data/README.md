# Local test data

Copy `mobile-numbers.example.json` to `mobile-numbers.json` and `onboarding-details.example.json` to `onboarding-details.json` before using tests that require these fixtures. Add only authorized test numbers to the local `numbers` list. The `used` list records consumed numbers; `staticOtp` lists authorized fixed-code test accounts.

The local fixture files and OTP attempt history are ignored by Git. Do not commit phone numbers, personal profile data, OTP messages, or API credentials.

Set `OTP_API_PHONE` (country-code format) and `OTP_API_SIGN` in the ignored root `.env` file or environment before using the OTP API helper. Individual calls may supply the phone argument instead of `OTP_API_PHONE`.

The helper enforces at most three OTP login attempts in ten minutes for numbers outside the configured static-code list. Do not reset its attempt log to bypass this limit.
