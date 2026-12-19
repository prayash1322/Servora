# Separate admin app

Move the existing admin session, provider queue, and catalog screens to a Next.js workspace. Run the admin locally on port 3100. Use its own host and same-origin API bridge when deployed. Keep the existing Express session as the authority.

The sign-in uses the supplied monochrome wordmark on an animated grid and puts the sign-in controls in a stable, readable surface. The workspace uses clear navigation, a single filter bar per queue, and compact data. Button motion is brief, interaction-driven, and respects reduced-motion preferences.

Verify the storefront no longer renders the admin screens, the Next.js app builds and type-checks, the proxy forwards only its declared API routes, and sign-in, catalog editing, and sign-out work at desktop and mobile widths.
