# Servora UI and feature handoff

**Resume with the [landing page and super admin handoff](servora-landing-and-admin-handoff.md)** for the latest priorities and verification checklist.

Saved on 13 December 2026 at the user's request. This is a backlog for the next session. The five screenshots from this turn document the defects and the 16 pasted React Bits snippets are implementation references. The user requested planning only in this turn.

## Decisions confirmed 14 December 2026

- Use one payment for a cart. Default to separate appointments with an option to apply one appointment to every service.
- Support Clerk email password and email code alongside Google and Apple.
- Use realistic portfolio sample terms pending owner copy for public launch.

## Implementation checkpoint, 14 December

The mobile dock now uses one supplied React Bits GlassSurface behind regular white Lucide icons. No colored tiles. SlideCommit tracks the summary width with ResizeObserver. Unpaid services sharing a checkout appear once with one order total. Paid services retain separate progress, codes and ratings. Keep payment and action components inside one keyed details view to prevent repeated sliders. Tested the three-service INR 1,494 order in Chrome after three refreshes.

The catalog now includes seasonal offers in the admin app. A code is limited to one checkout per customer and a campaign cap. Starting payment reserves the use. Reservations before payment expire after 15 minutes on the next list or create request. Abandoned gateway orders still need reconciliation. Do not release them without handling late captures.

Three builds, storefront lint, 62 backend tests and three storefront tests passed. Remaining verification includes live Clerk method configuration, provider sign-up, coupon concurrency, combined capture, cancellation, assignment, Resend delivery, both OTP stages and ratings. Portfolio terms are placeholders. The mobile and desktop Lighthouse runs before the My bookings fix scored 51 and 66 for performance, 100 for accessibility. Reduce initial JavaScript and remeasure. The supplied page transition demos are still pending. Current route motion uses CSS.

## 1. Fix the storefront before adding motion

- **Header and area picker.** Remove the full rectangular hover fill from the area selector. Use a compact location icon, a short current-area label where useful, and a subtle hover and focus treatment. Make search by area and PIN code return results, preserve the selection, and provide a working retry. Use an accessible search icon button where the action is clear. Keep Surat understated.
- **Catalog controls.** Fix category filtering, search and sorting together. In the screenshot, Plumbing is selected while electrical and AC results remain visible. Check that each category and sort option changes the results, that search can be combined with both, and that clearing search, refreshing the page and using browser Back behave correctly. Keep the controls compact and remove the double border around the focused search field while retaining a clear keyboard focus indicator.
- **My bookings.** Move the signed-in customer avatar and account menu into the global storefront header. Redesign the page around the booking list and next actions, with consistent loading, empty and error states. Verify that the retry reloads real bookings and distinguish signed-out, expired-session and network states.
- **Storefront typography.** In `codex-clipboard-a81c3854-3c4d-49c1-9db8-9c62c0276279.png`, the “Service unavailable” heading is oversized and heavy for a fallback state, and the surrounding navigation and link text feel too bold. Rework the customer storefront’s type scale and weights, with a compact heading for unavailable, empty and error states. Apply that fallback treatment to both the service-detail and booking routes. Keep the home hero prominent, use lighter text for navigation and secondary actions, and review reading sizes and line heights on desktop and mobile. The current family is Segoe UI; choose a replacement only after seeing it in context. Start in `frontend/src/index.css` and `frontend/src/storefront.css`.
- **Testing clue.** The screenshots came from the local preview on port 4176, which served sample catalog data. That preview did not exercise the live booking and location API paths, and its list response did not apply category filters. Reproduce on the normal app and API before attributing each failure to production code. Any preview used for review should support the journeys being demonstrated.

| Screenshot | Issue shown |
| --- | --- |
| `codex-clipboard-0d00cbc5-0667-4884-a21c-55dda43066a9.png` | Full fill on area selector hover |
| `codex-clipboard-fd8c34b2-700b-4ba6-8a0c-75240d0fb512.png` | Area picker failed to load |
| `codex-clipboard-89132362-175f-4b5b-84fb-b090c303788a.png` | Plumbing selected with unrelated cards still visible |
| `codex-clipboard-a4c77dc2-2d86-43b0-8ae0-9df632e8be3c.png` | Search has a nested focus border |
| `codex-clipboard-388b88d2-52a1-4a24-84e1-32ccf18b87ce.png` | Bookings failed to load and the account avatar is inside the page |

## 2. Storefront navigation and service discovery

- **GradualBlur** for a modern, translucent navbar. Keep navigation and account controls readable over the page content.
- **PillNav** for the desktop navigation with a gliding active indicator. Use it for navigation only. Keep the desktop Dock optional and give it a distinct purpose if used.
- **React Bits Dock** with a single dark frosted surface and white icons. The latest direction removes the individual colored GlassIcons tiles. Use it for bottom navigation on phones and tablets. Use recognizable icons with accessible names, a clear selected state and room for the device safe area. Check that the dock stays clear of checkout actions and the on-screen keyboard.
- **GlareHover** on service cards. Keep the glare restrained and avoid full-card hover fills. Touch users still need a clear tap target.
- **DepthCarousel** for featured services on the landing page. Keep the full catalog directly accessible. Support touch and keyboard navigation, and retain the responsive WebP and lazy-loading improvements.
- **AnimatedList** for service suggestions, area results and other short selection lists where it improves scanning. Check arrow keys, Enter, Escape, focus and reduced motion. Preserve useful loading, empty and error feedback.
- **Animate UI Pagination** on service listing pages. Preserve the search, category and sort in the URL when the page changes. Reset to page one when those controls change. Verify keyboard navigation, browser Back and Forward, and empty or out-of-range pages.

## 3. Authentication and booking flow

- Add visible sign-in and sign-up entry points. Give existing customers and providers a clear path to their appropriate sign-in experience with Clerk. Sign-up begins with a choice between **Customer** and **Provider**. Keep KYC copy out of the account-choice screen and keep provider verification inside provider onboarding. Confirm what the user means by two logins and which sign-in methods they expect before changing Clerk settings. Keep the separate super-admin sign-in design already approved.
- Use **Stepper** for the sign-up flow where it clarifies progress. Retain Clerk validation and the project's inline red-border and wiggle feedback. Continue users to the appropriate portal after auth and check role routing on the server.
- Add a public **Terms and Conditions** page and link to it from the storefront footer and the acceptance label in the customer/provider login form. Use the supplied **Animate UI Checkbox**, initially unchecked. Confirm with the user when existing accounts must accept updated terms and obtain their approved terms copy before publishing. Record the accepted version and time server-side once the acceptance policy is agreed.
- Add a customer **cart drawer** using the supplied **Animate UI Drawer** so customers can add multiple services, review or remove items, and proceed directly to checkout. Use the supplied **Animate UI Toggle** on Add to cart with a cart icon and an accessible pressed state in place of the demo bookmark. Confirm whether services share an appointment or can use different slots before implementing checkout. Revalidate prices and availability on the server and verify that payment retries do not create duplicate orders or bookings.
- Use **SlideCommit** as **Slide to pay** on the final payment screen. Fit the slider to the full inner width of the order summary and include the amount in its label. Completing the slide opens Razorpay Checkout, and payment is confirmed only after server verification. Preserve Razorpay Test Mode, provide a keyboard-accessible payment action, and guard against duplicate submissions.
- Remove the exact storefront payment copy `Razorpay Test Mode. No real charge.` Keep the payment environment and server-side checks intact.
- Use **FuseButton** for eligible customer cancellation. The customer can undo during the fuse. At expiry, show the **Animate UI AlertDialog**. Send the cancellation request only after explicit confirmation. Preserve existing payment and cancellation rules and verify dismiss, retry and failure behavior.
- Use **CodeSlots** for provider start and completion OTP entry. Support paste, keyboard input and mobile numeric keyboards. Preserve the agreed sequence. Assignment sends only booking confirmation. The start code appears in My bookings. After the provider requests completion, a fresh completion code appears for the customer and is emailed to them.

## 4. Offers and ratings

- **Offers.** Add a super-admin offer control for seasonal campaigns such as Diwali. Show the active offer and a real expiry countdown in the storefront, using **Counter** for the display. Let the customer apply a coupon during booking. Define dates, discount type and value, eligible services and finite redemption limits. Confirm whether limits are campaign-wide, per customer or both. Enforce eligibility, expiry, redemption and the discounted Razorpay amount on the server. Cover concurrent redemption, payment retries and abandoned checkout so a coupon cannot be counted repeatedly.
- **Ratings.** Add a real customer rating workflow and use **PeekRating** for the interaction. Scope submission to the booking owner after completion and prevent duplicates. Confirm where ratings appear and whether customers can edit them or add written feedback. Show aggregates only once real ratings exist.

## 5. Shared interactions across all three portals

- **Animate UI AlertDialog** for actions that need explicit confirmation. Use the supplied Base UI primitive wrapper as the reference and adapt its `cn`, button and theme imports to Servora. Start with the cancellation confirmation after the fuse expires. Preserve the hold-to-confirm interaction where already required. Check initial focus on the safe action, keyboard dismissal, focus return, reduced motion and pending or failed submissions. The reference is `Pasted text.txt` in attachment `a0f2555b-fe34-4de1-9754-2c0afe1b75b6`.
- **SwipeToast** for relevant success and error feedback on the customer, provider and admin portals. Include a dismiss button as well as swipe, announce messages accessibly, and keep field errors inline.
- **StatusMark** for meaningful states on all three portals. Examples include admin provider review, provider KYC upload and review, and customer booking or payment state. Use text where the icon alone would be ambiguous.
- **SquishSwitch** for genuine binary settings on each portal where they exist. Provider availability is a candidate. Retain keyboard support, accessible checked state and API error recovery. Keep filters and multi-choice actions in their appropriate controls.
- **Animate UI Select** for suitable dropdowns across the storefront, provider and admin portals. Start with booking date and time options. Preserve accessible labels, keyboard selection, blocked dates or slots, and existing validation.
- **Animate UI PageTransition** and **PageTransitionShared** across the three portals. Apply transitions to route content, preserve focus and scroll across navigation, and support reduced motion. Use the supplied inline code as the motion reference for each app's router.
- **Animate UI ThemeTogglerButton** across the three portals. Use the supplied inline code as the control reference and adapt theme persistence to the Next.js admin and React storefront/provider apps. Verify the light, dark and supported system states, contrast and first-paint theme on reload.

## Build and verification order

1. Reproduce the five screenshot issues against the normal app and API, then repair area selection, catalog filtering, search, sort and My bookings.
2. Refine the storefront shell and service discovery. Verify Chrome desktop, tablet and phone layouts, touch and keyboard input, visible focus, reduced motion and restrained hover. Use icons for straightforward actions and concise labels where meaning needs clarification. Keep the approved admin login design, direct provider job acceptance and the no-em-dashes preference.
3. Implement role entry and terms acceptance, the shared interaction components and the booking actions. Verify cancellation and payment retries plus the complete Clerk, Razorpay Test Mode, admin assignment, provider OTP and Resend sequence using test data.
4. Resolve booking holds and payment reconciliation before enabling multi-service checkout and coupon redemption. Implement cart checkout, offers and ratings with server-side tests for expiry, concurrency and access. Existing KYC approval consistency and production configuration are still launch work. See the [provider job handoff](provider-job-handoff.md) and [architecture](ARCHITECTURE.md).
5. Rerun storefront build, lint and Lighthouse after integrating motion. The last local fixture baseline was 96 mobile and 100 desktop, with zero layout shift in both passes.

## React Bits attachment index

Each ID identifies a `Pasted text.txt` attachment from this turn. The requested behavior above determines placement and scope.

| Component | Attachment ID |
| --- | --- |
| GlareHover | `35bc90af-ca0f-4a30-bac4-c753f703db46` |
| GradualBlur | `b99a037e-ef3f-422f-b757-d195126a5455` |
| DepthCarousel | `81339349-3cc4-4ba2-b781-5fb1ed88bf74` |
| AnimatedList | `e49fad3c-6398-4203-938f-372cc36a793d` |
| PillNav | `d0c6bc04-4dd4-4848-b1ea-70b35ae3b7d8` |
| Dock | `1e18e8c7-1c7e-41ca-8831-465982db8279` |
| GlassIcons | `71e742d6-2704-4ba7-a4d0-fdeeea22ea2d` |
| Counter | `65d6ef5f-7bc1-4985-8d3a-220963b98b06` |
| Stepper | `d1afce42-2102-429c-9486-a192377e6d9a` |
| SwipeToast | `1aabac7d-a300-424e-a022-116f476698f9` |
| StatusMark | `e5eaa66e-4f4f-474b-9849-d9c057315cab` |
| CodeSlots | `35b180e3-af91-4aa2-8128-3ebbbd42b6b4` |
| FuseButton | `199b23c0-c0c5-43f3-a456-d73dfc41c575` |
| SlideCommit | `6691fb57-9f6a-4c28-b019-ab6ef7374235` |
| PeekRating | `da0022d6-baa6-4e65-9172-911181a25e49` |
| SquishSwitch | `4d927f98-63a7-49ad-8de6-abaa4e2bee41` |

## Animate UI component references

| Component | Reference |
| --- | --- |
| Drawer | Attachment `55d8dc4e-8e12-4945-b26f-bc24c0c1accb` |
| Pagination | Attachment `205cf84e-00de-4378-a91f-12cb961aec8c` |
| Select | Attachment `65ca54ee-d949-40d0-b405-1ec82955e5af` |
| Checkbox, Toggle, PageTransition, ThemeTogglerButton | Inline code in the same request as the three attachments above |
