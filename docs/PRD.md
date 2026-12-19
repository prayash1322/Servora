# Servora - Product Requirements Document

## Product intent

Servora is a trusted home-services marketplace for a single launch city. It helps households book verified professionals for urgent and planned repairs without negotiating unclear prices or relying on unknown contacts.

The first release must feel like a real consumer product: customers discover a service quickly, understand the price and guarantee, choose a slot, pay securely, and can see exactly what happens next. The platform administrator operates the marketplace, rather than being a separate customer-facing role.

## Users

### Customer

- Wants a trustworthy service professional with clear pricing and a convenient arrival window.
- Books a service, manages addresses, pays online, approves additional work, follows the job, and receives an invoice and warranty.

### Service provider

- Applies with service skills and verification documents.
- Sets availability and service areas, accepts jobs, uses start/completion OTPs, submits additional-part quotes, and views earnings.

### Platform administrator

- Verifies providers, curates services and price cards, monitors bookings, resolves problems, and controls the marketplace.
- This is the product owner’s operational workspace.

## Launch MVP

### Customer experience

1. High-trust landing page with a location selector, service category entry points, social proof, transparent promise, and strong booking calls-to-action.
2. Category and service exploration for Electrical, Plumbing, and AC Repair.
3. Service details with inclusions, exclusions, base/inspection price, expected duration, warranty, and serviceability by pin code.
4. Clerk sign-in/sign-up during booking only.
5. Address selection, date/time-slot selection, booking review, and Razorpay Test Mode checkout.
6. Booking confirmation and booking history with clear status progression.

### Marketplace operations

1. Admin approval/rejection of provider applications and their KYC documents.
2. Admin-managed categories, services, prices, warranty days, city/pin-code serviceability, and booking assignment.
3. Provider availability, assigned-job view, job acceptance, Start OTP, Completion OTP, image upload, and extra quote submission.
4. Customer approval/rejection of an extra quote before it changes the final amount.
5. Payment verification, invoice data, review submission, and warranty period recording.

## Scope boundaries

Not in the first release: live map tracking, automatic provider dispatch optimization, real bank payouts, production KYC API integration, multi-city operations, cash collection reconciliation, subscriptions, and native mobile apps.

## Product principles

- Make trust visible before asking for a booking.
- Never hide the main service price or warranty.
- Keep each booking step short, reversible, and understandable.
- Show only relevant information at each stage.
- Use a considered visual system, real service context, and useful content; avoid generic marketplace/dashboard decoration.

## Success measures

- A visitor can reach a service detail page within two actions from the landing page.
- A signed-in customer can complete a booking in under four booking steps after selecting a service.
- Every completed booking has an auditable status timeline, payment record, and warranty date.
- An admin can approve a provider and make a service bookable without database edits.

