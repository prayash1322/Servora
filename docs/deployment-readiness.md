# Servora deployment checkpoint

**Hold deployment.** Local production builds passed. Hosted configuration and integrated testing remain open. Keep Razorpay in test mode for the portfolio.

## What passed locally

- All three production builds, storefront lint, 68 backend tests and 3 storefront tests.
- The npm production dependency audit reported zero known vulnerabilities. No configured backend secret matched the scanned JS, CSS, HTML or JSON browser assets. This check only detects literal matches.
- The storefront Vercel configuration covers all six current non-root client routes. Check direct visits and refresh on the deployed preview.

## Prepare the deployment

1. Servora now has a dedicated Git root in Urban-company_PJ. Review the staged files before committing and pushing to origin. Keep the root lockfile, packages and all workspaces together. Exclude private files, logs and build outputs.
2. Use Node 24 and run npm ci at the workspace root. Keep shared packages accessible to each build. The provider imports the admin wordmark and the API imports shared address validation.
3. Choose final HTTPS origins for each app. For a public Clerk production instance, configure an owned domain and the required DNS records. Test the customer-to-provider session transfer across the actual deployed origins. Separate domains may need Clerk satellite configuration.
4. Deploy Express as a Node service from the repository root. Start it with npm start -w urban-company_pj. Configure NODE_ENV=production, the host port, MONGO_URI, the three SUPER_ADMIN settings and a stable BOOKING_OTP_SECRET. Use a MongoDB deployment supporting transactions. Set CLIENT_ORIGIN and CLERK_AUTHORIZED_PARTIES to the exact customer and provider origins separated by commas. Set CLERK_SECRET_KEY for the same instance used by both browser apps.
5. Configure server-only Razorpay test credentials and the webhook secret. Point the test webhook to the API origin followed by /api/payments/webhook. Configure Resend credentials, an authorized sender and ImageKit settings. Check actual inbox delivery and private document access with dummy data.
6. Configure these app settings before building. Browser API URLs include /api. App origins have no trailing slash. Keep secrets out of VITE variables.

| App | Root | Build | Settings |
| --- | --- | --- | --- |
| Customer | frontend | npm run build | VITE_API_URL, VITE_PROVIDER_URL, VITE_CLERK_PUBLISHABLE_KEY |
| Provider | apps/provider | npm run build | VITE_API_BASE_URL, VITE_STOREFRONT_URL, VITE_CLERK_PUBLISHABLE_KEY |
| Admin | apps/admin | npm run build | ADMIN_APP_ORIGIN, ADMIN_API_BASE_URL |

Use Vite dist output for customer and provider. Use the Next.js runtime for admin. Enable access to files outside each app root within the repository.

## Before sharing a demo URL

- Verify admin login with TOTP, logout, pricing, availability, offers, KYC review and assignment. Confirm signed-out requests are rejected and sessions expire.
- Test separate customer and provider accounts, saved addresses, single and multi-service checkout, payment verification, webhook retries, receipt, assignment confirmation, start code, completion email and rating. Check both desktop and mobile.
- Confirm direct navigation to /terms, /my-bookings, /checkout and service URLs on the deployment host. Repeat Lighthouse with the deployed Clerk configuration. See [UI checks](ui-verification.md) for the local results and remaining mobile performance work.
- Keep the demo clearly labeled. Real transactions require separate payment integration work, business terms and a review of personal data handling.

References include [Vercel Vite routing](https://vercel.com/docs/frameworks/frontend/vite), [Clerk production setup](https://clerk.com/docs/guides/development/deployment/production) and [Clerk satellite domains](https://clerk.com/docs/guides/dashboard/dns-domains/satellite-domains).
