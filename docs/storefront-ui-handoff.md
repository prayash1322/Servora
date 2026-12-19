# Servora storefront checkpoint

Paused on 12 December 2026 at the user's request.

## Design target

The latest storefront is better and looks reasonably good, but the user still finds it generic and has not signed off. The quality benchmark is the polish of Urban Company and Yes Madam. Use their service discovery, visual hierarchy, imagery, and booking flow as references while keeping Servora's own identity. [Urban Company Surat](https://www.urbancompany.com/surat/) · [Yes Madam](https://www.yesmadam.com/beauty-at-home-services)

Keep the UI easy to use and free of filler copy, decorative pills, invented metrics or reviews, and em dashes. Use clear labels, meaningful icons, and consistent alignment. Keep Surat understated and let customers select their area. The user previously approved the admin sign-in design and wants providers to accept jobs directly from their dashboard.

## Where to resume

- Start with the customer storefront and follow the path from homepage through catalog, service details, and booking review. Compare the whole journey on desktop and phone. Inspect the visual rhythm, typography, photo crops, spacing, and booking actions in Chrome before deciding what to change.
- Keep the working area picker, service search and category filters, visible pricing and durations, and inline field validation. The area picker uses the existing location API. Provider availability by area and a Google Maps integration are still pending.
- Razorpay Test Mode checkout is implemented. Live verification still requires a customer sign-in, a captured test payment, super admin assignment, and checking the receipt and completion email. [Provider job handoff](provider-job-handoff.md)

## Current baseline

The storefront has a compact navy search panel, illustrative images for fan installation, tap repair, and AC servicing, and compact service rows on phones. The latest frontend build and lint passed. Chrome verified image loading, service search, and no horizontal scrolling at a 320px viewport. The local preview used `http://127.0.0.1:3234/` with the seeded catalog. If the preview process has stopped, restart the local frontend and API.

The design notes are in [DESIGN.md](DESIGN.md). The storefront starts in `frontend/src/pages/LandingPage.jsx` and the shared storefront styles are in `frontend/src/storefront.css`.
