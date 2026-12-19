# Customer Booking Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a polished, production-shaped customer landing and booking experience backed by a catalog API, with a distinctive visual system and no generic AI-dashboard patterns.

**Architecture:** Keep the existing Vite React client and Express API. The client uses React Router for the journey, Axios for transport, and TanStack Query for server state; the API exposes public catalog endpoints and validates data at the boundary. Real Clerk and Razorpay wiring follows after this slice has a stable UI and catalog contract.

**Tech Stack:** React 19, Vite, Tailwind CSS 4, React Router, Axios, TanStack Query, Node.js, Express 5, MongoDB/Mongoose, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-08-local-service-hub-design.md`, `docs/PRD.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`

## Global Constraints

- Customer-facing experience is the primary product surface; admin is operational and follows later.
- Launch scope starts with Electrical, Plumbing, and AC Repair in one configured city.
- Prices, inclusions, exclusions, duration, and warranty must be visible before booking.
- Do not use fake testimonials, fake metrics, or placeholder photography presented as real customer evidence.
- Keep service amounts server-derived; never trust a client-submitted total.
- Use human-readable booking copy and accessible focus/contrast states.
- Keep Impeccable installed without automatic edit hooks until the project opts into them.

## Review Focus

- Empty catalog or API failure: landing page remains useful and explains the next action instead of rendering broken cards. Test in Task 3.
- Mobile-width navigation and booking controls: no clipped content or inaccessible controls. Verify in Task 4.
- Service price/warranty data: service detail must show the API values without inventing defaults. Test in Task 3.
- Invalid booking inputs: date, slot, address, and service ID are rejected with field-level messages. Test in Task 5.
- Role and payment boundaries: customer UI cannot establish provider/admin authority or mark a payment paid. Covered by architecture tests in the follow-up plan.

### Task 1: Frontend foundation and visual tokens

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/App.jsx`
- Create: `frontend/src/app/router.jsx`
- Create: `frontend/src/app/queryClient.jsx`
- Create: `frontend/src/components/layout/SiteHeader.jsx`
- Create: `frontend/src/components/ui/Button.jsx`
- Create: `frontend/src/components/ui/StatusPill.jsx`

**Interfaces:**
- Produces a routed application shell with `/`, `/services`, `/services/:slug`, and `/book/:serviceId` routes.
- Produces CSS tokens for ink, paper, accent, muted, success, warning, border, radius, and shadow values; use a warm paper/deep ink/copper-lime accent direction rather than default Tailwind blue.

- [ ] **Step 1: Add the required frontend dependencies** (`react-router-dom`, `axios`, `@tanstack/react-query`).
- [ ] **Step 2: Write a route smoke test** that renders the application shell and asserts the landing route contains the service-search entry point.
- [ ] **Step 3: Run the test and verify it fails** because the routed shell does not exist.
- [ ] **Step 4: Implement the query client, router, tokens, header, buttons, and route shell.** Keep the header responsive and make focus-visible states explicit.
- [ ] **Step 5: Run `npm test`/the frontend test command and `npm run build`; verify the shell builds with no lint/build errors.**
- [ ] **Step 6: Commit:** `feat: establish customer app shell and visual tokens`.

### Task 2: Catalog API and seed data

**Files:**
- Modify: `backend/src/app.js`
- Modify: `backend/server.js`
- Create: `backend/src/models/Category.js`
- Create: `backend/src/models/Service.js`
- Create: `backend/src/routes/catalog.routes.js`
- Create: `backend/src/controllers/catalog.controller.js`
- Create: `backend/src/data/catalog.seed.js`
- Create: `backend/test/catalog.routes.test.js`

**Interfaces:**
- `GET /api/categories` returns `{ categories: Category[] }`.
- `GET /api/services?category=<slug>&pinCode=<string>` returns `{ services: Service[] }`.
- `GET /api/services/:id` returns `{ service: Service }` or a 404 error body.
- `Service` includes `id`, `categorySlug`, `title`, `description`, `basePrice`, `inspectionFee`, `estimatedMins`, `warrantyDays`, `inclusions`, `exclusions`, and `isActive`.

- [ ] **Step 1: Write route tests** for category listing, service detail fields, and unknown-service 404.
- [ ] **Step 2: Run `node --test test/catalog.routes.test.js` and verify the tests fail** because the routes/models are missing.
- [ ] **Step 3: Implement catalog models and public routes.** Use MongoDB when configured and a deterministic seed fallback for local UI development; never let a client provide price fields to a booking endpoint.
- [ ] **Step 4: Run the catalog test file and verify all cases pass.**
- [ ] **Step 5: Commit:** `feat: add public service catalog API`.

### Task 3: Landing page and service explorer

**Files:**
- Modify: `frontend/src/app/router.jsx`
- Create: `frontend/src/api/catalogApi.js`
- Create: `frontend/src/hooks/useCatalog.js`
- Create: `frontend/src/pages/LandingPage.jsx`
- Create: `frontend/src/pages/ServiceExplorerPage.jsx`
- Create: `frontend/src/components/catalog/ServiceCard.jsx`
- Create: `frontend/src/components/catalog/TrustStrip.jsx`
- Create: `frontend/src/components/catalog/ServiceCategoryRail.jsx`
- Create: `frontend/src/pages/__tests__/LandingPage.test.jsx`

**Interfaces:**
- `catalogApi.listCategories()` and `catalogApi.listServices(params)` use Axios and return the API payload data.
- `useCategories()` and `useServices(filters)` are TanStack Query hooks with stable query keys.

- [ ] **Step 1: Write landing-page tests** for the primary booking entry point, visible starting price, visible warranty/trust language, and empty/error catalog state.
- [ ] **Step 2: Run the tests and verify they fail** because the pages/components do not exist.
- [ ] **Step 3: Implement the landing and explorer pages.** Use the visual tokens, an editorial hero, focused category rail, service cards with price/duration, and a restrained trust section. Avoid invented numbers or reviews.
- [ ] **Step 4: Run frontend tests and `npm run build`; verify responsive layout classes and accessible labels are present.**
- [ ] **Step 5: Run Impeccable’s detector against the frontend source and fix any high-confidence anti-pattern findings.**
- [ ] **Step 6: Commit:** `feat: build customer landing and service explorer`.

### Task 4: Service detail and booking shell

**Files:**
- Create: `frontend/src/pages/ServiceDetailPage.jsx`
- Create: `frontend/src/pages/BookingPage.jsx`
- Create: `frontend/src/components/booking/BookingProgress.jsx`
- Create: `frontend/src/components/booking/SlotPicker.jsx`
- Create: `frontend/src/components/booking/AddressForm.jsx`
- Create: `frontend/src/components/booking/BookingSummary.jsx`
- Create: `frontend/src/pages/__tests__/BookingPage.test.jsx`

**Interfaces:**
- Booking draft shape: `{ serviceId, address: { label, line1, city, pinCode }, slotDate, slotTime }`.
- `validateBookingDraft(draft)` returns `{ valid: boolean, errors: Record<string, string> }`.

- [ ] **Step 1: Write tests** for rendering API-backed price/warranty, selecting one slot, and rejecting missing address/date/slot.
- [ ] **Step 2: Run tests and verify they fail** because the detail/booking components are missing.
- [ ] **Step 3: Implement the detail and booking shell.** Keep one primary decision per screen, preserve selected service context, and show a final summary before payment.
- [ ] **Step 4: Run frontend tests and build; verify keyboard navigation and mobile layouts.**
- [ ] **Step 5: Commit:** `feat: add service detail and booking flow shell`.

### Task 5: Booking API contract and confirmation state

**Files:**
- Create: `backend/src/models/Booking.js`
- Create: `backend/src/routes/booking.routes.js`
- Create: `backend/src/controllers/booking.controller.js`
- Create: `backend/src/services/booking.service.js`
- Create: `backend/test/booking.service.test.js`
- Modify: `frontend/src/pages/BookingPage.jsx`
- Create: `frontend/src/pages/BookingConfirmationPage.jsx`

**Interfaces:**
- `POST /api/bookings` accepts `{ serviceId, address, slotDate, slotTime }` and calculates all amounts server-side.
- Successful response is `{ booking: { id, bookingNumber, status, baseAmount, inspectionFee, totalAmount, warrantyDays } }`.
- `GET /api/bookings/:id` returns the customer-safe booking summary.

- [ ] **Step 1: Write service tests** for server-derived totals, invalid service rejection, and duplicate slot protection.
- [ ] **Step 2: Run tests and verify they fail** because the booking service is missing.
- [ ] **Step 3: Implement the booking service and routes.** Keep authentication pluggable for this slice; add the Clerk middleware boundary before any non-demo deployment.
- [ ] **Step 4: Connect the booking form to the API and render confirmation with booking number, selected slot, amount, and next status.**
- [ ] **Step 5: Run backend tests, frontend tests, and both builds.**
- [ ] **Step 6: Commit:** `feat: create bookings and confirmation state`.

### Task 6: Visual QA and handoff gate

**Files:**
- Modify: `docs/DESIGN.md` if visual decisions evolve
- Modify: frontend files only where QA identifies defects

- [ ] **Step 1: Run the app at desktop, tablet, and mobile widths.**
- [ ] **Step 2: Inspect landing, explorer, detail, booking, error, and confirmation states.**
- [ ] **Step 3: Fix the three highest-impact visual or usability issues, prioritizing hierarchy, mobile overflow, and action clarity.**
- [ ] **Step 4: Run all backend tests, frontend tests, builds, and the Impeccable detector.**
- [ ] **Step 5: Commit:** `chore: verify customer booking vertical slice`.

