# Servora - Experience and Design Direction

The storefront is still awaiting design sign-off. See the [storefront UI handoff](storefront-ui-handoff.md) for the latest feedback and remaining work.

## Experience thesis

The product should feel like a calm, accountable local service rather than a flashy delivery app. The customer arrives with a household problem and needs three answers immediately: can this be fixed, what will it cost, and can I trust the person entering my home?

## Primary journey

```text
Landing page -> service category -> service detail -> sign in when needed
-> address and slot -> payment -> confirmation -> booking tracking
```

The landing page is the product’s first conversion surface. It should lead with a problem-solving search/location module, then show focused service categories, transparent service promises, real provider verification signals, and only the social proof needed to reduce hesitation.

## Visual direction

- Snow `#fffafb` anchors light surfaces. Onyx `#00100b` grounds text and dark surfaces. French Blue `#274690` identifies actions and selection. Coffee Bean `#1e000e` gives warmth to contrast accents and errors. Grey `#857e7b` applies to controls and is darkened for readable secondary text.
- The storefront and admin import the same palette and semantic tints from `packages/theme/palette.css`.
- Use clear section titles, restrained sizing, and compact service information. Avoid promotional labels on task controls.
- The storefront uses original illustrative photography for the technician and the three launch services. Use service-specific imagery where it is available, with no invented customer or provider identity.
- Use a deliberate grid with generous breathing room on the landing page and denser, task-oriented layouts inside booking and admin flows.
- Motion should explain state changes such as slot selection, quote approval, and booking status; it must never delay the task.

## Customer page requirements

### Landing page

- Keep area selection and My bookings in the header. The area picker uses the service-location API and remembers the selection.
- Put search and categories in the compact homepage panel. On phones, show the controls and illustrated service list before decorative photography. The search URL preserves the service text and category filters.
- Service cards that expose a starting price and time expectation without forcing a click.
- Trust section explaining verification, transparent prices, OTP job protection, and warranty.
- Show the selected area with the address field. The picker covers currently listed areas and does not determine provider availability.

Urban Company’s Surat storefront informed the priority of location, category search, price and duration. Yes Madam informed the use of imagery to show the service setting. [Urban Company Surat](https://www.urbancompany.com/surat/) · [Yes Madam](https://www.yesmadam.com/beauty-at-home-services)

### Booking pages

- Persistent booking context: selected service, base price, and what is included.
- One decision per step: location, schedule, address, then payment.
- Inline validation and clear empty/error states.
- Accessible keyboard focus, labelled controls, sufficient color contrast, and mobile-first layouts.
- The booking review shows the appointment, address and itemized total before Razorpay Test Mode Checkout. Confirmation links the customer to their booking. An interrupted checkout can be continued from My bookings.

### Booking status

Use human-readable stages: `Booking received`, `Technician assigned`, `On the way`, `Work in progress`, `Awaiting your approval`, and `Completed`. Do not expose raw internal codes to customers.

## Admin experience

Admin is an operational tool, not the visual focus of the public brand. It should favor information density, filters, status clarity, and safe confirmation for impactful actions such as provider approval, price changes, and refunds.

Servora Operations is a standalone Next.js app. The supplied silver wordmark anchors an Onyx sign-in page with a French Blue wave and a high-contrast form. Button labels flip and fade letter by letter on hover or keyboard focus. Text buttons keep the liquid hover effect. The wave rests in hidden tabs and respects reduced-motion preferences.

The signed-in admin workspace shows registered users, booking volume, paid payment value and pending provider approvals. The seven-day chart switches between bookings created and verified payment value. The oldest applications lead to the provider review queue, and the booking and payment tables use text statuses.

The provider workspace shares the dashboard’s navigation, spacing and chart styles. It shows assignment activity, assigned bookings, verification status and availability. Document uploads sit on a separate Verification screen. On phones, the metric grid becomes two columns and the chart and tables stack in reading order.

Both signed-in dashboards use a cool, light navigation rail with French Blue for selections. White metric surfaces carry blue, teal and amber labels. The provider dashboard opens on active bookings and puts the next action in each row. Admin can open the approval queue directly from the overview. Text labels accompany every status. [Gentelella dashboard reference](https://gentelella.colorlib.com/) · [Metis dashboard reference](https://metis.colorlib.com/index.php) · [IBM data visualization guidance](https://www.ibm.com/design/language/data-visualization/design/basics/)

[Shopify’s index-table guidance](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table) informed the placement of filters and search. [Linear’s interface refresh](https://linear.app/now/behind-the-latest-design-refresh) informed the navigation hierarchy. [Vercel’s table guidance](https://vercel.com/geist/table) informed the use of consistent columns and tabular numerals.

## Anti-patterns

- No gradient-heavy, card-everywhere landing page.
- No fake usage metrics, fake testimonials, or fake provider ratings.
- No stock-looking dashboard charts without a decision they help the admin make.
- No critical information only on hover or communicated only by color.

