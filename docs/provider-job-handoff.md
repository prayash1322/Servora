# Servora provider job handoff

## Booking flow

1. Super admin assigns a paid booking to an approved provider who serves the booking PIN code. Resend submits the assignment confirmation.
2. The provider accepts the job. The customer opens My bookings and shares the start code when the provider arrives. The provider enters it to start work.
3. The provider selects Mark work finished. Servora generates a fresh completion code, shows it in My bookings and submits it by email. The customer checks the work before sharing the code.
4. The provider enters the completion code. The job moves to History and the code stops appearing in My bookings. If a completion code expires, the provider can request a fresh one.

## Verification

- The API suite covers the assignment and lifecycle routes, customer ownership, private code responses, expiry, renewal and replay.
- The flow was exercised in Chrome with an isolated in-memory booking and simulated accounts and email. The fixture reached Completed in the provider’s history and the customer’s code disappeared.
- The separate live Clerk and Resend run still requires an authenticated super admin, an approved test provider, a paid test booking and access to the test customer inbox.

## Local configuration

- The customer booking page reads `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_API_URL`. Configure the latter with the API base including `/api` when using a nondefault backend.
- The backend uses `BOOKING_OTP_SECRET` when configured and otherwise uses `CLERK_SECRET_KEY`. Keep that secret stable while codes are active.
- The storefront can create a pending booking and open Razorpay Test Mode Checkout. A captured test payment makes the booking eligible for admin assignment.
