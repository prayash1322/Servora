# Servora backend

## Run locally

1. Copy `.env.example` to `.env` and fill every required value. Keep the existing `.env` private and rotate any credential that has been shared.
2. Generate the one-time super-admin TOTP secret and QR:

```powershell
node src/scripts/setup-admin-totp.js
```

Copy the printed base32 secret into `SUPER_ADMIN_TOTP_SECRET`, then restart the server. The admin password is the bcrypt hash in `SUPER_ADMIN_PASSWORD_HASH`; there is intentionally no admin password-reset endpoint.

```powershell
npm test
npm run dev
```

## Integration order

1. `POST /api/admin/auth/login` with email, password and six-digit TOTP. The response sets the short-lived HTTP-only admin session cookie.
2. Customer/provider clients authenticate with Clerk, then call `POST /api/me/sync` to create their Servora profile.
3. Providers submit profile/KYC through `/api/providers`; the admin reviews `/api/admin/providers` and approves or rejects.
4. Customers create a booking and complete Razorpay Test Mode Checkout. The API verifies the signature, then matches the captured payment to the stored order and amount before marking the booking paid.
5. The admin assigns a verified provider. The assignment email contains the booking confirmation. The customer sees the start code in My bookings. A fresh completion code appears there and is sent via Resend after the provider marks the work finished.
6. The provider accepts, starts with the customer’s start OTP, can submit an extra quote, and completes with the completion OTP.

Set the Razorpay dashboard to capture payments automatically. Point its signed `payment.captured` webhook to the externally reachable `POST /api/payments/webhook` endpoint. Checkout also verifies capture directly, so a local test can confirm a payment without a public webhook endpoint.

Run `npm run seed:catalog` from `backend` to insert the launch catalog into the configured development database. Existing records stay intact and the command requires a Razorpay test key.

## API protection notes

- Admin sessions are random opaque tokens stored as SHA-256 hashes in MongoDB with TTL expiry and revocation.
- Clerk routes require a verified bearer token and an active Servora role profile.
- Customer booking reads are ownership-scoped; invalid IDs return safe 404s instead of Mongoose cast errors.
- `CLIENT_ORIGIN` lists the storefront and provider origins for cross-origin bearer requests. Set both HTTPS origins in production. Clerk uses that list unless `CLERK_AUTHORIZED_PARTIES` is set. Admin cookies go through the admin app’s same-origin proxy.
- `/api/health` checks the HTTP process. `/api/ready` requires an active MongoDB connection. Startup waits for MongoDB and the admin session indexes. Use `npm start` for the non-watch process.
- Request bodies are capped, Mongo-style operator keys are rejected, baseline security headers are set, and admin/OTP-sensitive routes are rate-limited.
- OTPs expire after 30 minutes and are single-use; provider assignment checks service PIN coverage.
- Razorpay webhook event IDs are persisted uniquely so duplicate deliveries do not repeat payment side effects.
- Customers can cancel unpaid bookings before checkout starts. They can resume an interrupted checkout from My bookings. Cancellation after checkout starts and refunds require a payment reconciliation policy.
