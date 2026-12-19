# Servora | Landing page and super admin handoff

## Resume here before deployment

- Clerk branding is the next decision. In development, check Settings > Branding > Remove "Secured by Clerk" branding. The production toggle requires a paid plan. No dashboard change was confirmed. Custom Clerk forms were discussed but have not been requested for implementation. Keep the separate admin login unchanged.
- The local backend has a dedicated booking OTP secret and the Resend onboarding sender. Resend confirmed delivery to the account owner only. Configure the secret separately on the host. Never commit environment files.
- Latest checks passed 69 backend tests and 3 customer tests. Admin mobile Lighthouse scored 70 performance, 100 accessibility and 100 best practices. See [UI verification](ui-verification.md).
- Check Git status before committing. The initial staging predates the admin and OTP changes. No push or deployment was performed in this session.
- Follow [deployment readiness](deployment-readiness.md) for hosted origins and Clerk setup. Register the Razorpay test webhook at the public HTTPS API host under /api/payments/webhook. Verify the full signed-in customer, admin and provider flow with a test payment. The previous automated lifecycle used simulated identities and payments.

Update for 19 December 2026. See [UI verification](ui-verification.md) for the shared Animate UI transitions, bundle reductions and latest browser checks. This supersedes the earlier transition and performance notes below.

Saved 14 December 2026. Resume here. This checkpoint documents the next work. No new UI or API changes were made during this handoff.

Use the [previous feature handoff](servora-ui-and-feature-handoff.md) for component references, screenshots, product decisions and outstanding payment tests. Preserve the approved super admin login. Keep customer, provider and admin experiences separate.

## 16 December 2026 verification

- All three production builds passed. Admin typecheck, storefront lint, 65 backend tests and 3 storefront tests passed. Vite still warns about large chunks.
- Newman passed 26 isolated admin requests including pricing, availability, offers, provider reviews and assignment. Each signed-out run passed 18 requests and 36 assertions against Express and the Next proxy. The local API smoke suite passed 4 requests and 8 assertions.
- Chrome showed a ₹349 fan installation plus ₹99 inspection, totaling ₹448 in cart and checkout. Empty address validation worked. The provider terms link now opens the storefront on port 5173. Admin and provider were signed out. Chrome injected a cz-shortcut-listen body attribute on the admin page, resulting in a hydration warning.
- Next verify signed-in pricing saves and refresh with a test service, customer checkout with a stale cart, then a paid test booking through assignment, provider acceptance, start code, completion email and rating. No real catalog updates, payments, KYC decisions or emails were made in this pass.

## 15 December 2026 progress

- Implemented an authenticated service list and availability switch through Express, the Next proxy and the admin catalog. The original gap below describes the starting point. The public catalog now reads the database and reports errors instead of substituting demo services. The storefront uses the local Vite proxy for the default development API. No real provider decisions, bookings, payments, email or catalog mutations were made during verification.
- Refined the homepage, live category shortcuts, service cards and tap repair link. Chrome displayed the three active services, one matching Plumbing result, the mobile carousel and dock, and the cart drawer with its scheduling link. Dark mode switched, but a settled dark screenshot timed out. Check again on mobile and tablet.
- Passed all three builds, storefront lint, 63 backend tests and 3 storefront tests. The new catalog test runs Express with isolated model methods and checks the public list and details through both state changes.
- Run `newman run postman/Servora-Admin-Access.postman_collection.json` for 17 signed-out requests and 34 assertions. Passed against Express and the Next proxy. For the proxy use the admin origin header and the base URL `http://localhost:3100/api/ops`. Run `node postman/admin-sandbox.cjs` with Newman resolvable on NODE_PATH for 22 isolated signed-in and lifecycle requests. This uses temporary credentials, in-memory model substitutes and simulated ImageKit and Resend. There is no connection to MongoDB in that runner.
- Main web bundle fell from 980 to 713 kB after splitting the route, drawer and account steps. Lighthouse on the local production preview with VITE_API_URL=/api scored mobile 49 then 65 and desktop 68 then 65. Accessibility was 100 on both. Final largest contentful paint was 1.4 s mobile and 0.9 s desktop. Scores vary with host load.
- Component audit found React Bits integrations listed below in source, including the updated release-only SquishSwitch. GlassIcons remain superseded by plain dock icons. Animate UI drawer, cart toggle, alert, pagination, customer select, checkbox and theme primitive are imported. Outstanding items include native selects in AdminCatalog, Offers and AssignBooking, CSS page transitions, and full browser checks of authenticated components. Verify VITE_PROVIDER_URL before deploying since production lacks the dev fallback.
- Next step is a signed-in Chrome check at `http://localhost:3100/catalog`. The protected page showed the session skeleton followed by Operations sign-in. Use a designated test service and verify persistence and public visibility after each change. Do not store credentials or OTPs in the project notes. Live customer/provider, payment and email verification remains open.

## 1. Make every service switchable

**Confirmed gap from source inspection.** The backend already has `Service.isActive` and authenticated `PATCH /api/admin/catalog/services/:id/status` with JSON `{"isActive":false}` or `true`. It matches the service's `id`. The admin client in `apps/admin/lib/adminApi.js` reads public `/services`, which filters out inactive records. It has no service status method. The offer switch controls campaigns only. A disabled service would disappear from that public list.

- [x] Add an authenticated admin list returning active and inactive services. Check the Next proxy under `apps/admin/app/api/ops`, client methods and query invalidation for both list and status updates. Keep public reads active-only.
- [x] In `apps/admin/components/AdminCatalog.jsx`, put a labeled SquishSwitch on every service row, including newly published services. Show availability clearly, lock only the saving row, restore state on failure and provide retry feedback.
- [ ] Create a category and two services through the dashboard. Turn one off, reload and sign in again. Confirm it remains manageable, the other stays available, and turning it back on restores the same record without duplication.
- [ ] Check home, category, search, direct URL, saved cart, quote and checkout. Reject new bookings for disabled services server-side even from an old cart. Preserve existing paid appointments and history. Test with the database connected and check that sample data cannot silently reintroduce disabled services.

### Edit existing service pricing

- [x] Use the pencil beside each base price to edit both amounts on active and paused rows. Preview the total before discounts, cancel or save.
- [x] Connect the editor through the Next proxy to the authenticated Express pricing route. Creation and editing require whole nonnegative rupees and a positive combined total. Only the two price fields change.
- [x] Reject changed base prices or inspection fees before reserving slots. The storefront refreshes the quote and asks for another review. Existing booking snapshots remain unchanged.
- [ ] Verify persistence after reload and updated prices on service cards, details, cart and checkout. Proposed pricing rule for review: preserve amounts on existing bookings and payment orders. If a cart price changes, show the revised total before the customer commits to payment.
- [ ] Test edits on active and inactive services, invalid amounts, unauthorized requests, failed saves and stale carts. Verify new bookings use the updated server-calculated price.

## 2. Redesign the customer homepage

- [ ] Review the live experience in Chrome alongside Urban Company and Yes Madam. Use their clear discovery and booking flows as references. Create an original Servora layout with specific services, useful pricing and consistent photography.
- [ ] Start in `frontend/src/pages/LandingPage.jsx`, `storefront.css` and `experience.css`. Prioritize location, service search, categories and a direct path to book. Keep Surat subtle. Show real active services, including admin additions without hardcoded photos. Give missing images a deliberate fallback.
- [ ] Refine type scale, spacing, navigation, hover and focus states. Avoid oversized headings, decorative pills, filler copy, duplicate controls and em dashes. Keep the black transparent wordmark on light surfaces, restrained French Blue accents and readable dark mode.
- [ ] Check area and PIN search, filters, sorting, pagination, deep links, cart and account access. Capture desktop, tablet and phone screenshots in both themes. Verify keyboard navigation, reduced motion, slow loads, empty results, errors and retries. Check the dock clears the footer and payment controls.

## 3. Audit every requested component in the rendered UI

For each item record the portal, route, trigger, source file and observed result. A file in `packages/ui` alone does not establish integration. Compare with the supplied React Bits and Animate UI examples in the previous handoff. Fix missing integrations and flag any demo-only substitutes.

| Check | Where to verify |
| --- | --- |
| GlareHover, DepthCarousel | Service cards and featured services, including touch and keyboard |
| GradualBlur, PillNav, AnimatedList | Desktop header, service search and area results |
| Dock, GlassSurface, GlassIcons | Phone and tablet. Latest direction supersedes colored GlassIcons. Keep one dark frosted surface with normal white icons |
| Counter, Stepper | Real offer expiry and sign-up role selection. Existing users sign in directly |
| SwipeToast, StatusMark, SquishSwitch | All three portals. Check upload, booking and review feedback, offers and service availability |
| CodeSlots, PeekRating | Provider start and completion codes, customer rating after completion |
| FuseButton, Animate UI AlertDialog | Cancellation countdown, undo and final confirmation before mutation |
| SlideCommit | One full-width Slide to pay control per checkout, even after repeated refreshes |
| Animate UI Drawer, Toggle, Pagination, Select | Multi-service cart, add/remove state, catalog pages, date/time and other selections |
| Animate UI Checkbox | Terms acceptance and footer link to the terms page |
| PageTransition, ThemeTogglerButton | All portals. Prior checkpoint reported CSS-only transitions. Verify actual component usage and persistent themes |
| WaveGrid, GlassSurface, SpecularButton, LiquidButton, FlipText, FlipFadeText, HoldButton | Check approved login and existing button treatments against latest choices. Preserve eye icon, letter animation and immediate clicks. Hold with wave effect belongs only in the reusable destructive confirmation dialog |
| react-loading-skeleton | All portals. Check slow network, layout stability, existing data during refresh and retry after errors |

## 4. Verify super admin control end to end

Inventory every mounted route in `backend/src/app.js` against the Next proxy, admin client, dashboard and `postman/Servora-Admin.postman_collection.json`. Exercise both API and Chrome UI with isolated test records. Record expected and actual status, persisted change and customer/provider impact. Keep credentials, OTPs and private documents out of evidence.

- [ ] Auth login with password and TOTP, session lookup, expiry and logout. Verify protected reads and writes reject unauthenticated, customer and provider sessions.
- [ ] Overview counts and graphs reconcile with users, approvals, bookings and payments after changes.
- [ ] Category and service lists, creation, duplicate and invalid submissions, availability and reactivation. Check price, duration, category and image presentation after reload.
- [ ] Offer list, creation, enable/disable, expiry, usage caps and concurrent redemption.
- [ ] Provider filters, private document listing and viewing, document decisions, provider approval/rejection with reasons and verified status.
- [ ] Assign only paid bookings to eligible providers. Verify assignment confirmation, customer-only start code, fresh completion code in the customer panel and Resend email after work, then completion and rating.
- [ ] Reconcile any remaining admin operations without a UI. Document missing capabilities separately before adding new destructive actions.

## Verification baseline

The last skeleton update passed all three production builds, frontend lint, three frontend tests and nine skeleton rendering checks. Browser verification of skeletons is pending. Vite reported large chunks. Rerun backend and frontend tests, builds, Postman, Chrome workflows and mobile/desktop Lighthouse after changes. Keep live Clerk, Resend and Razorpay test-mode outcomes distinct from simulated results. Do not mark the project ready until each outstanding check has evidence or a named blocker.
