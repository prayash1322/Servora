# Deploying the three Servora panels

The API runs separately on Render. Use [Vercel New Project](https://vercel.com/new) to import the same GitHub repository, `prayash1322/Servora`, once per panel. Reuse any existing projects. Select branch `main`, Node.js 24 and the root for each app below.

| Suggested project | Root | Framework | Build | Output |
| --- | --- | --- | --- | --- |
| servora-admin | apps/admin | Next.js | npm run build | Framework default |
| servora-provider | apps/provider | Vite | npm run build | dist |
| servora-web | frontend | Vite | npm run build | dist |

Keep automatic npm installation enabled. Allow source files outside the root directory in each project's build settings. Each app needs the repository's shared packages. Use the root lockfile. See [Vercel monorepos](https://vercel.com/docs/monorepos).

## Production variables

Set these under each project's Settings > Environment Variables. Replace the angle-bracket placeholders with the actual stable production domains shown under Settings > Domains. Use HTTPS, omit trailing slashes and avoid temporary commit-specific preview URLs.

If domains are unknown, deploy once to allocate them. Add the exact URLs and redeploy each affected project before testing. Never place private keys in VITE variables.

### Admin

```dotenv
ADMIN_API_BASE_URL=https://servora-api-r7ev.onrender.com/api
ADMIN_APP_ORIGIN=https://<admin-domain>
```

The Next.js server proxies API requests. A different admin browser origin will fail the mutation origin check. Keep the admin password hash and authenticator secret on Render only.

### Provider

```dotenv
VITE_API_BASE_URL=https://servora-api-r7ev.onrender.com/api
VITE_STOREFRONT_URL=https://<customer-domain>
VITE_CLERK_PUBLISHABLE_KEY=<publishable-key>
```

### Customer

```dotenv
VITE_API_URL=https://servora-api-r7ev.onrender.com/api
VITE_PROVIDER_URL=https://<provider-domain>
VITE_CLERK_PUBLISHABLE_KEY=<same-publishable-key>
```

### Render

Replace any temporary placeholder origins. Save and redeploy the API. Leave the other secrets intact.

```dotenv
NODE_ENV=production
CLIENT_ORIGIN=https://<customer-domain>,https://<provider-domain>
CLERK_AUTHORIZED_PARTIES=https://<customer-domain>,https://<provider-domain>
```

## Verify

1. Use one Clerk instance for both browser apps and the matching backend secret. Enable email/password, email codes, Google and Apple as needed. Both apps rewrite /sso-callback to their SPA. Check the exact deployed origins and OAuth return URLs against the instance configuration.
2. Check the customer homepage and refresh /my-bookings. Open signup and select each role. Test new email verification, existing account sign-in, password recovery and each enabled social provider.
3. Test a provider signup starting on the storefront. A redirect alone cannot guarantee shared sessions across different domains. If the provider app asks for sign-in, use its own form. See [Clerk cross-domain authentication](https://clerk.com/docs/guides/dashboard/dns-domains/satellite-domains) before relying on automatic sign-in.
4. Test the stable admin URL with TOTP, refresh /catalog and sign out. Check that customer and provider API requests go to Render and admin requests use /api/ops on the admin host.
5. Verify [API readiness](https://servora-api-r7ev.onrender.com/api/ready). Use the [test booking walkthrough](../README.md#test-a-booking) and Razorpay test credentials. The test webhook URL is https://servora-api-r7ev.onrender.com/api/payments/webhook.
