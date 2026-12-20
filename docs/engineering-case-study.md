# Building Servora with AI assistance

A customer pays once for two visits. Who gets each job, what do they get to see, and what happens if two providers accept at once? Those questions shaped the project more than the choice of framework.

## How we worked

Prayash defined the service rules, selected the integrations, configured deployment and tested flows on real screens. Codex helped trace problems across the React storefront, provider portal, Next.js admin and Express API, then wrote changes and regression tests. Screenshots and manual testing caught problems that successful builds missed. One example was a mobile carousel drawing over the floating dock. Another was an unreadable selected filter in dark mode. Both are reasons to test actual screens at phone widths and in both themes.

## Decisions worth explaining in an interview

### A successful login could still leave a user missing

Clerk had two verified accounts while the admin dashboard counted one local customer. The dashboard reads MongoDB. A Clerk identity alone does not create a complete local profile. We separated authentication from the app role, reconciled the missing role with the owner, and checked customer permissions at the API. Providers can browse the public catalog. A customer booking requires the customer role. The separate admin uses a password hash, authenticator code and server-validated session cookie.

### Postal search and service coverage answer different questions

The original picker only knew four areas. The [local Surat directory](../backend/src/services/surat-pins.json) uses a [postal CSV snapshot](https://github.com/arobindo/pincode-india-csv/blob/main/indian-post-offices.csv) plus local neighborhood labels. It lets us suggest areas without sending addresses to a third party. The snapshot needs periodic updates and does not validate a street address.

The [coverage check](../backend/src/services/job-offers.js) matches the PIN and active category against approved, verified, available providers with active accounts. The checkout repeats the check on the server before creating the booking. A single uncovered item blocks the cart. Coverage can change and does not reserve a particular worker. Slot conflicts are checked separately. Free-text trades still need aliases. A future migration to category IDs would remove that ambiguity.

### Two providers, one job

Previously, a paid booking could wait for an admin. Now an eligible provider sees the service, time and PIN while the street address stays private. A visible active list checks every 20 seconds, pausing during code entry. We chose polling for simplicity. The tradeoff is a short delay and more API traffic as usage grows.

The [claim operation](../backend/src/services/booking-lifecycle.service.js) repeats the booking conditions in a single MongoDB update. Payment must be confirmed, the slot must still be ahead, and the provider field must still be empty. The winner gets the job. A stale request gets HTTP 409. Only the winner triggers the confirmation email. Admin reassignment checks the previous owner and rotates the start code before work begins.

### A payment and a completed visit are different events

A multi-service checkout has one payment and separate job records. The API calculates prices from the catalog and checks for changed prices. A checkout request ID lets a retry recover the existing booking. Razorpay runs in test mode for the demo.

The customer sees a start code in My bookings. Assignment email contains no code. Only after the provider requests completion does the customer get a fresh completion code in the app and by email. The provider must own the job and submit the right code at the right stage. An email delivery failure must never count as job completion.

### Deployment issues that looked like login bugs

One Google sign-in ended at a missing Vercel deployment. We traced it to the provider destination. Use the full deployed HTTPS origin in the storefront build and redeploy after changing Vite configuration. Keep private keys on the backend. For Render, verify the trusted proxy configuration, readiness endpoint and logs separately from browser authentication.

## How to verify the claims

Run `npm run test:api` at the repository root. [Matching tests](../backend/test/job-offers.test.js) exercise area search, suspended users, stale offers, competing claims, email invocation and reassignment. [Lifecycle tests](../backend/test/provider-jobs.test.js) cover both OTP stages. These tests use fixtures. They cannot prove live delivery, database behavior under production load or perfect security.

Before a live launch, repeat the [demo](demo-script.md) against a staging database, verify webhook delivery, confirm production identity and sender configuration, test real devices and monitor availability. Record any failures and add a regression test before claiming a fix.
