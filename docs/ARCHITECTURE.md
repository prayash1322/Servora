# Servora - Architecture

## System shape

```text
React + Vite client
  |-- Clerk authentication UI and session token
  |-- Axios + TanStack Query for API data
  |-- Razorpay Checkout (test mode)
  |-- ImageKit upload integration
        |
        v
Express API
  |-- Clerk token verification and role middleware
  |-- Booking, catalog, provider, admin, payment modules
  |-- Razorpay order creation, signature verification, webhooks
  |-- ImageKit server-side upload authorization
        |
        v
MongoDB / Mongoose
```

## Authentication and authorization

Clerk owns passwords, sessions, and identity. The API verifies Clerk session tokens. MongoDB stores a platform user profile keyed by `clerkUserId`, including `role` (`customer`, `provider`, or `admin`) and product-specific details.

Roles are enforced on the server for every protected route. The frontend may hide inaccessible navigation, but it never acts as the authorization boundary. The initial admin account is assigned manually through a controlled environment/configuration process, never through a public role-selection screen.

## Core domain models

- `User`: Clerk ID, name, contact details, role, addresses, status.
- `Provider`: user reference, skills, experience, KYC asset references, service areas, verification status, availability, rating summary.
- `Category` and `Service`: public catalog, rate card, inclusions/exclusions, duration, warranty, active state.
- `Booking`: immutable booking number, selected service, address snapshot, time slot, provider reference, status history, OTP hashes, amounts, extra quote, warranty date.
- `Payment`: booking reference, Razorpay order/payment IDs, stored amount in INR, status, signature verification metadata. Razorpay order requests use paise.
- `Review` and `Complaint`: post-service feedback and support workflow.

## Booking state model

```text
draft -> pending_payment -> booked -> assigned -> on_the_way
-> in_progress -> quote_pending (optional) -> in_progress
-> completed -> warranty_active

Cancellation is allowed only before in_progress.
```

State changes are server-side transitions with a status-history entry. Only the customer can approve an extra quote; only the assigned, verified provider can begin or complete the job; only an admin can manually reassign or resolve disputes.

## Payments

The API calculates all chargeable amounts from the stored booking/service data, creates a Razorpay order in paise, and returns only the required checkout data. The API verifies the Razorpay signature before marking a payment paid. Razorpay credentials, signature secrets, and ImageKit private keys remain server-only environment variables.

## File uploads

Multer receives multipart files at Express endpoints. The server validates type/size, uploads to ImageKit, and stores ImageKit file IDs/URLs in MongoDB. KYC files use restricted access rules; before/after job images and profile photos have their own validation and retention policy.

## API organization

```text
src/
  modules/
    auth/ catalog/ bookings/ providers/ admin/ payments/ uploads/
  middleware/
    authenticate/ authorize/ validate/ error-handler/
  models/ routes/ services/ utils/
```

Use request schemas at the route boundary, consistent error responses, ownership checks, and idempotency protection for payment verification and completion operations.

## Admin overview

`GET /api/admin/overview` requires a valid super-admin session and returns `Cache-Control: private, no-store`. The admin app forwards the request through its same-origin API proxy.

- `providers` contains the total pending count and the five oldest pending applications, with trade and submission date.
- `bookings` contains the total paid and unassigned count and the eight most recently created bookings, with booking number, service title, slot and status.
- `payments` contains the total count of unconfirmed payment orders and the eight most recently updated payments, with booking number, amount in INR, status and update time.

The same overview includes registered user counts by role, verified provider counts, all-time booking and completion totals, and the count and INR value of payments currently paid. The last seven India-local calendar days include booking creation and verified payment value. Days without activity have a value of zero.

`GET /api/providers/me` includes a private jobs summary for the signed-in provider profile. Verified providers receive counts, recent assignments and seven days of assignment activity. The job projection contains booking references, service titles, slots and statuses.

`GET /api/provider/jobs?view=active&page=1` lists up to 12 assigned jobs per page for the signed-in, verified provider profile. The history view lists completed and cancelled jobs. Acceptance uses `PATCH /api/provider/jobs/:id/accept`. Start and completion use `POST /api/provider/jobs/:id/start` and `POST /api/provider/jobs/:id/complete` with a six-digit `code`. The API applies each transition only while the provider, stage, and applicable OTP still match.

Assignment delivers both codes through the customer’s existing booking email. The start code expires at the later of the end of the booking date in India and 30 minutes after assignment. The completion code becomes usable when work starts and expires 24 hours later. Provider responses exclude customer contact details and the plaintext codes and hashes.

The response omits customer contact details, street addresses, OTP data, payment signatures and gateway identifiers. A failed read returns an error, so the overview can distinguish unavailable data from an empty queue.

## Deployment assumptions

- Client deployed separately from the API with environment-specific origins.
- API exposes health checks and receives Razorpay webhooks over HTTPS.
- MongoDB Atlas stores operational data.
- ImageKit stores media.
- Environment variables are managed by the deployment platform, never committed.

