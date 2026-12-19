# Local Service Hub - Approved-direction Design Specification

## Intent

Build a real, customer-first home-services marketplace for one launch city. The customer-facing landing and booking experience is the primary product surface. The user is the platform administrator and needs operational controls to curate and run the marketplace.

## Goals

- Convert visitors into confident service bookings through transparent prices, verification, OTP protection, and warranty information.
- Deliver a polished customer journey before expanding administrative depth.
- Provide a secure foundation for Clerk, Razorpay Test Mode, MongoDB, and ImageKit.

## Non-goals

- Simulating nationwide scale, live location tracking, automated payouts, or third-party KYC checks in the first release.

## Approaches considered

1. Customer-first vertical slice: a complete landing-to-confirmation booking journey, with the minimum admin/provider operations needed to support it.
2. Backend-first marketplace: all APIs and roles before polished customer UX.
3. Role-by-role build: finish one role at a time.

The selected approach is customer-first vertical slice. It best matches the product goal: a real service business lives or dies on the customer’s trust and booking experience. The domain and authorization layers will still be designed for later provider and admin expansion.

## Technical calls

- Keep the existing React/Vite/Tailwind and Express/MongoDB foundations.
- Use Clerk for identity and API token verification; roles remain in MongoDB.
- Use Axios and TanStack Query together: Axios transports requests, while TanStack Query manages server state.
- Use Multer with ImageKit for media uploads.
- Use Razorpay Test Mode with server-created orders and server-side signature verification.

## Delivery sequence

1. Establish the API/client foundations, authentication, roles, and catalog data model.
2. Build the landing, catalog, service detail, and booking journey using real API data.
3. Add payment verification, confirmation, and customer booking tracking.
4. Build the minimum provider workflow and admin controls that make the customer flow operational.
5. Add quotes, OTP lifecycle, reviews, warranty, and dispute operations.

## Builder defaults

- Launch with Electrical, Plumbing, and AC Repair in one configured city.
- Use manually assigned providers for the first release, with later matching automation.
- Require online payment of the defined booking/service amount in Test Mode; cash-after-service remains a future option.

