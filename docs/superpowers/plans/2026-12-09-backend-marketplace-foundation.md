# Servora Backend Marketplace Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a secure backend for Servora in the order super admin, provider, then customer, with Clerk identity, KYC approval, payment-before-assignment, Resend receipts, and Postman-verifiable APIs.

**Architecture:** Super admin authentication is separate from Clerk: an env-configured email and bcrypt password hash are combined with one-time TOTP verification, then a random server-side session token is stored hashed in MongoDB and sent in an HTTP-only cookie. Customers and providers authenticate with Clerk session tokens; MongoDB stores their Servora profile and role. Booking/payment decisions are made server-side, with Razorpay verification preceding provider assignment and Resend handling transactional payment email.

**Tech Stack:** Node.js, Express 5, MongoDB/Mongoose, Clerk Express SDK, bcryptjs, cookie-parser, Zod, Razorpay Node SDK, Resend SDK, Multer, ImageKit SDK, otplib, qrcode, Node test runner, Postman collection.

**Spec:** `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/superpowers/specs/2026-12-08-local-service-hub-design.md`

## Global Constraints

- Super admin is not a Clerk user and has no self-service password reset.
- Super-admin password is a bcrypt hash in environment configuration; the plaintext password is never stored.
- Super-admin TOTP is enrolled once using a QR code; the resulting secret is manually stored in environment configuration.
- Super-admin sessions are random, server-validated, short-lived, revocable, and stored only as hashes in MongoDB.
- Session cookies are HTTP-only and SameSite strict; `Secure=false` is permitted only in development and `Secure=true` is mandatory outside development.
- Customers and providers use Clerk for sign-up, sign-in, email verification, and forgot-password recovery.
- Provider Clerk identity verification is separate from Servora KYC approval; only an approved provider gets the blue verified badge and job access.
- Razorpay payment must be verified before provider assignment; COD is not supported.
- Resend is for transactional payment-success email, not Clerk password recovery.
- KYC files and provider photos are uploaded through Multer and stored in ImageKit; private KYC assets are never exposed through public URLs.
- Never log passwords, TOTP secrets, Clerk tokens, Razorpay secrets, reset/session tokens, or KYC contents.

## Review Focus

- Missing/invalid super-admin cookie: every admin route returns 401 and does not reveal whether the account exists. Test in Task 2.
- Replayed/expired TOTP or session token: authentication fails and the token cannot create a second active session. Test in Task 2.
- Clerk user with missing/incorrect Servora role: provider/admin-only routes deny access. Test in Task 4.
- Provider KYC upload with invalid type/size or pending provider: file is rejected or provider cannot accept jobs. Test in Task 5.
- Razorpay callback with invalid signature or mismatched amount: payment stays unpaid and assignment/email do not occur. Test in Task 7.

### Task 1: Backend foundation and configuration boundary

**Files:**
- Modify: `backend/package.json`
- Modify: `backend/src/app.js`
- Modify: `backend/server.js`
- Create: `backend/src/config/env.js`
- Create: `backend/src/middleware/error-handler.js`
- Create: `backend/src/middleware/validate.js`
- Create: `backend/src/utils/http-error.js`
- Create: `backend/test/config.test.js`

**Interfaces:**
- `env` exports validated values for `NODE_ENV`, `PORT`, `MONGO_URI`, `CLERK_SECRET_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `IMAGEKIT_*`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD_HASH`, `SUPER_ADMIN_TOTP_SECRET`, and session TTL.
- `validate(schema)` is Express middleware that returns a stable 400 error body with field issues.
- `errorHandler` returns `{ error: { code, message, details? } }` without stack traces outside development.

- [ ] **Step 1: Write failing tests** for missing required env values and stable validation/error response shape.
- [ ] **Step 2: Run `npm test` and verify the tests fail** because configuration and middleware do not exist.
- [ ] **Step 3: Add dependencies and implement validated configuration, JSON parsing, CORS origin configuration, request IDs, validation middleware, and error handling.** Do not load production secrets into tests.
- [ ] **Step 4: Run `npm test` and verify all foundation tests pass.**
- [ ] **Step 5: Commit:** `feat: establish secure backend foundation`.

### Task 2: Super-admin password, TOTP enrollment, and sessions

**Files:**
- Create: `backend/src/models/AdminSession.js`
- Create: `backend/src/services/admin-auth.service.js`
- Create: `backend/src/controllers/admin-auth.controller.js`
- Create: `backend/src/routes/admin-auth.routes.js`
- Create: `backend/src/scripts/setup-admin-totp.js`
- Create: `backend/src/middleware/require-admin-session.js`
- Create: `backend/test/admin-auth.service.test.js`
- Create: `postman/Servora-Admin.postman_collection.json`

**Interfaces:**
- `POST /api/admin/auth/login` accepts `{ email, password, totpCode }`; success sets `servora_admin_session` and returns `{ admin: { email } }`.
- `POST /api/admin/auth/logout` revokes the current session and clears the cookie.
- `GET /api/admin/auth/me` returns the authenticated admin email.
- `createAdminSession({ email, userAgent, ip })` returns a raw one-time token and persists only its hash plus `expiresAt`.
- `requireAdminSession` attaches `req.admin` after validating cookie hash, expiry, and revocation.
- `node src/scripts/setup-admin-totp.js` prints an `otpauth://` URI and QR output; the operator manually copies the generated secret into `.env`.

- [ ] **Step 1: Write failing tests** for bcrypt password verification, valid/invalid TOTP, session expiry/revocation, and cookie flags (`HttpOnly`, `SameSite=Strict`, Secure according to `NODE_ENV`).
- [ ] **Step 2: Run the focused tests and verify they fail** because the admin auth service is missing.
- [ ] **Step 3: Implement the setup script, auth service, session model, login/logout/me routes, and middleware.** Generate tokens with cryptographic randomness, hash them before persistence, and enforce a short TTL.
- [ ] **Step 4: Run focused tests and verify all admin auth tests pass.**
- [ ] **Step 5: Add the Postman requests and environment variables for login, me, logout, and protected-route testing.**
- [ ] **Step 6: Commit:** `feat: add super admin totp session authentication`.

### Task 3: Super-admin operational shell

**Files:**
- Create: `backend/src/models/Category.js` (extend existing model if present)
- Create: `backend/src/models/Service.js` (extend existing model if present)
- Create: `backend/src/models/City.js`
- Create: `backend/src/models/PinCode.js`
- Create: `backend/src/routes/admin-catalog.routes.js`
- Create: `backend/src/controllers/admin-catalog.controller.js`
- Create: `backend/test/admin-catalog.test.js`
- Modify: `postman/Servora-Admin.postman_collection.json`

**Interfaces:**
- Admin-only CRUD for categories, services, cities, and serviceable pin codes.
- Every write validates price, duration, warranty, category, and active-state fields.
- Public catalog routes return only active records and never expose internal audit fields.

- [ ] **Step 1: Write failing tests** for admin-only access, service creation, activation/deactivation, and public filtering of inactive records.
- [ ] **Step 2: Run tests and verify they fail** because the protected catalog operations are missing.
- [ ] **Step 3: Implement models, admin routes, and ownership/role middleware.** Record `createdBy`, `updatedBy`, and an audit event for price/status changes.
- [ ] **Step 4: Run the focused tests and verify they pass.**
- [ ] **Step 5: Add Postman requests for catalog administration and run them against a local test database.**
- [ ] **Step 6: Commit:** `feat: add super admin catalog operations`.

### Task 4: Clerk integration and Servora user profiles

**Files:**
- Modify: `backend/package.json`
- Create: `backend/src/middleware/require-clerk-auth.js`
- Create: `backend/src/middleware/require-role.js`
- Create: `backend/src/models/User.js`
- Create: `backend/src/services/clerk-sync.service.js`
- Create: `backend/src/routes/me.routes.js`
- Create: `backend/test/clerk-auth.test.js`
- Modify: `postman/Servora-Admin.postman_collection.json`

**Interfaces:**
- `requireClerkAuth` verifies the Clerk session token using the official Clerk Express SDK and sets `req.clerkUserId`.
- `requireRole('customer'|'provider')` loads the MongoDB profile and denies missing, suspended, or wrong-role users.
- `POST /api/me/sync` creates/updates a Servora `User` from verified Clerk identity without allowing the client to choose `admin` role.
- `GET /api/me` returns the current Servora profile and Clerk ID.

- [ ] **Step 1: Write failing tests** for missing token, invalid token, suspended user, role escalation attempt, and successful profile sync.
- [ ] **Step 2: Run tests and verify they fail** because Clerk middleware/profile model are missing.
- [ ] **Step 3: Implement official Clerk verification, user sync, role checks, and safe profile routes.** Treat Clerk identity metadata as untrusted until server-side policy maps it to a Servora role.
- [ ] **Step 4: Run focused tests and verify all pass using dummy signed fixtures only.**
- [ ] **Step 5: Commit:** `feat: integrate clerk identities and role profiles`.

### Task 5: Provider onboarding, KYC, and approval

**Files:**
- Create: `backend/src/models/Provider.js`
- Create: `backend/src/models/KycDocument.js`
- Create: `backend/src/services/imagekit.service.js`
- Create: `backend/src/routes/provider.routes.js`
- Create: `backend/src/routes/admin-provider.routes.js`
- Create: `backend/src/controllers/provider.controller.js`
- Create: `backend/src/controllers/admin-provider.controller.js`
- Create: `backend/src/middleware/upload.js`
- Create: `backend/test/provider-approval.test.js`
- Modify: `postman/Servora-Admin.postman_collection.json`

**Interfaces:**
- `POST /api/providers/profile` creates or updates a pending provider profile.
- `POST /api/providers/kyc` accepts validated multipart documents and stores private ImageKit references.
- `GET /api/providers/me` returns provider status and missing onboarding requirements.
- `GET /api/admin/providers?status=pending` lists reviewable providers.
- `PATCH /api/admin/providers/:id/approve` or `/reject` records reviewer, reason, timestamp, and blue-badge eligibility.

- [ ] **Step 1: Write failing tests** for pending status, invalid upload rejection, admin approval, rejection reason, and denied job access before approval.
- [ ] **Step 2: Run tests and verify they fail** because provider/KYC workflows are missing.
- [ ] **Step 3: Implement Multer limits and MIME validation, ImageKit private upload, provider state transitions, admin review routes, and audit events.** Never return raw KYC URLs to customers.
- [ ] **Step 4: Run focused tests and verify all pass.**
- [ ] **Step 5: Add Postman requests for provider onboarding and admin approval.**
- [ ] **Step 6: Commit:** `feat: add provider onboarding and kyc approval`.

### Task 6: Customer catalog, location, and booking preparation

**Files:**
- Create: `backend/src/models/Address.js`
- Create: `backend/src/models/Booking.js`
- Create: `backend/src/routes/location.routes.js`
- Create: `backend/src/routes/customer-booking.routes.js`
- Create: `backend/src/controllers/location.controller.js`
- Create: `backend/src/controllers/customer-booking.controller.js`
- Create: `backend/test/customer-booking.test.js`
- Modify: `postman/Servora-Customer.postman_collection.json`

**Interfaces:**
- `GET /api/locations/search?q=` returns serviceable location suggestions from the configured location provider adapter; the provider key stays server-only.
- `POST /api/bookings/quote` accepts service, location, date, and slot and returns server-calculated pricing.
- `POST /api/bookings` creates a `pending_payment` booking with an address snapshot and slot hold; it cannot assign a provider.
- `GET /api/bookings` and `GET /api/bookings/:id` return only the authenticated customer’s records.

- [ ] **Step 1: Write failing tests** for serviceability, customer ownership, server-derived quote, slot conflict, and no provider assignment before payment.
- [ ] **Step 2: Run tests and verify they fail** because customer booking preparation is missing.
- [ ] **Step 3: Implement location-provider abstraction, address snapshotting, quote calculation, slot hold, and customer ownership checks.** Start with a deterministic adapter for tests; integrate the selected maps provider through environment configuration later.
- [ ] **Step 4: Run focused tests and verify all pass.**
- [ ] **Step 5: Add Postman requests for location search, quote, booking creation, and customer history.**
- [ ] **Step 6: Commit:** `feat: add customer location and booking preparation`.

### Task 7: Razorpay payment-before-assignment and Resend receipt

**Files:**
- Create: `backend/src/models/Payment.js`
- Create: `backend/src/services/razorpay.service.js`
- Create: `backend/src/services/resend.service.js`
- Create: `backend/src/routes/payment.routes.js`
- Create: `backend/src/controllers/payment.controller.js`
- Create: `backend/src/jobs/payment-email.job.js`
- Create: `backend/test/payment-verification.test.js`
- Modify: `postman/Servora-Customer.postman_collection.json`

**Interfaces:**
- `POST /api/payments/create-order` creates a Razorpay order from a pending booking and returns public checkout fields.
- `POST /api/payments/verify` verifies order/payment/signature and exact amount, marks payment paid idempotently, then makes the booking eligible for provider assignment.
- `POST /api/payments/webhook` verifies Razorpay webhook signature and reconciles payment status idempotently.
- Resend sends a payment-success receipt to the customer only after verified paid state; email failure does not roll back a paid payment.

- [ ] **Step 1: Write failing tests** for invalid signature, amount mismatch, duplicate verification, unpaid booking assignment, and successful receipt job enqueue.
- [ ] **Step 2: Run tests and verify they fail** because payment services are missing.
- [ ] **Step 3: Implement Razorpay order creation, signature/webhook verification, idempotency keys, payment state transitions, and Resend receipt job.** Keep all secrets server-only and amounts in paise.
- [ ] **Step 4: Run focused tests and verify all pass with Razorpay test fixtures and a mocked Resend transport.**
- [ ] **Step 5: Add Postman requests for order creation, verification, webhook, and receipt state.**
- [ ] **Step 6: Commit:** `feat: add verified razorpay payment and resend receipt`.

### Task 8: Provider assignment and OTP job lifecycle

**Files:**
- Create: `backend/src/models/BookingEvent.js`
- Create: `backend/src/services/booking-lifecycle.service.js`
- Create: `backend/src/routes/provider-jobs.routes.js`
- Create: `backend/src/routes/admin-bookings.routes.js`
- Create: `backend/test/booking-lifecycle.test.js`
- Modify: `postman/Servora-Provider.postman_collection.json`

**Interfaces:**
- Admin can assign a verified provider only to a paid booking.
- Provider can accept, start with customer Start OTP, submit extra quote, and complete with Completion OTP.
- Customer can approve/reject extra quote; status history records actor and timestamp.
- OTP values are hashed and never returned after creation.

- [ ] **Step 1: Write failing tests** for paid-only assignment, verified-provider-only acceptance, OTP one-time use, quote approval, and terminal completion.
- [ ] **Step 2: Run tests and verify they fail** because lifecycle transitions are missing.
- [ ] **Step 3: Implement the explicit booking state machine and event history.** Reject illegal transitions with stable conflict errors.
- [ ] **Step 4: Run focused tests and verify all pass.**
- [ ] **Step 5: Add Postman requests for assignment, accept, start, quote, approve, and complete.**
- [ ] **Step 6: Commit:** `feat: add paid booking provider lifecycle`.

### Task 9: Postman collection runner and security gate

**Files:**
- Create: `postman/Servora.postman_environment.json`
- Create: `postman/Servora-README.md`
- Create: `backend/test/security-boundaries.test.js`
- Modify: `docs/ARCHITECTURE.md`

- [ ] **Step 1: Write failing boundary tests** for role separation, cookie flags, secret redaction, KYC privacy, payment idempotency, and ownership checks.
- [ ] **Step 2: Run tests and verify they fail** for every uncovered boundary.
- [ ] **Step 3: Implement the smallest fixes and add the documented Postman collection runner sequence.**
- [ ] **Step 4: Run backend tests, the Postman collection against a local fixture environment, and the security-audit guidance checklist.**
- [ ] **Step 5: Record any needs-validation deployment controls separately; do not claim production security from local tests alone.**
- [ ] **Step 6: Commit:** `chore: verify backend security boundaries and api collection`.

