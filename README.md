# Servora

Book home services in Surat, pay for several appointments together, and confirm each job with the professional at your door.

[Run locally](#run-locally) · [Test a booking](#test-a-booking) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/deployment-readiness.md)

> **Portfolio demo** · Checkout uses Razorpay test mode. Use fictional customer details and sample verification documents.

## Project walkthrough video

[Watch the Servora walkthrough on Google Drive](https://drive.google.com/file/d/1dSTX80_fN--YGIeDlhrT9eo6LoWMz0ZE/view?usp=sharing)

## One checkout, separate appointments

A customer needs a tap repaired and a ceiling fan installed. They can choose the same time for both services or schedule each separately. They pay once. Each job then has its own provider assignment, start code and completion confirmation.

| Workspace | What you can do | Built with |
| --- | --- | --- |
| [Customer](frontend) | Search by service and area, compare prices, save an address, apply offers, book and rate a visit | React, Vite, TanStack Query |
| [Provider](apps/provider) | Submit verification documents, set availability, claim matching paid jobs and confirm progress | React, Vite |
| [Super admin](apps/admin) | Review private documents, approve providers, change prices and availability, manage offers and assign paid bookings | Next.js, React |
| [API](backend) | Validate access, calculate prices, reconcile payments and enforce booking transitions | Express, MongoDB, Mongoose |

The apps share [UI components, theme and validation code](packages). Clerk handles customer and provider identity. The admin signs in separately with a password and authenticator code. The API validates a short-lived, HTTP-only session cookie.

## Run locally

Use **Node.js 24**, npm and a MongoDB deployment that supports transactions, such as Atlas or a local replica set. Run commands from the repository root unless a step says otherwise.

### 1. Install the workspaces

```sh
git clone https://github.com/prayash1322/Servora.git
cd Servora
npm ci
```

Copy each template once. Keep existing local files if you have already configured the project.

| Template | Local copy |
| --- | --- |
| [API](backend/.env.example) | `backend/.env` |
| [Customer](frontend/.env.example) | `frontend/.env.local` |
| [Provider](apps/provider/.env.example) | `apps/provider/.env.local` |
| [Admin](apps/admin/.env.example) | `apps/admin/.env.local` |

### 2. Configure the API and admin

In `backend/.env`, set `MONGO_URI`, `PORT=3000` and `SUPER_ADMIN_EMAIL`. Keep both local browser origins in `CLIENT_ORIGIN`.

Generate a bcrypt hash for `SUPER_ADMIN_PASSWORD_HASH`. This PowerShell example prompts privately and passes the password to Node through standard input.

```powershell
$password = Read-Host "Admin password" -AsSecureString
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
([System.Net.NetworkCredential]::new("", $password)).Password | node -e "const p=require('fs').readFileSync(0,'utf8').replace(/\r?\n$/, ''); if (!p || Buffer.byteLength(p)>72) throw Error('Use 1 to 72 bytes'); console.log(require('bcryptjs').hashSync(p,12))"
Remove-Variable password
```

Generate a separate `BOOKING_OTP_SECRET` and save the output in the same file. Keep it stable while booking codes are active.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Run the one-time authenticator setup from the backend directory. Scan the QR code, save the printed `SUPER_ADMIN_TOTP_SECRET` in `backend/.env`, then return to the root.

```sh
cd backend
node src/scripts/setup-admin-totp.js
cd ..
```

### 3. Connect external services

| Service | Configuration |
| --- | --- |
| Clerk | Use one development instance. Set `VITE_CLERK_PUBLISHABLE_KEY` in the customer and provider apps and `CLERK_SECRET_KEY` in the API. |
| Razorpay | Set the test key ID, key secret and webhook secret in the API. For webhook testing, send `payment.captured` to a public HTTPS URL ending in `/api/payments/webhook`. |
| ImageKit | Set the public key, private key and URL endpoint in the API for private provider document uploads. |
| Resend | Set `RESEND_API_KEY` and `EMAIL_FROM`. For a domain-free test, use `Servora <onboarding@resend.dev>` and the [Resend account owner's inbox](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). |

Only put public values in `VITE_*` variables. Leave the two Vite API URLs blank locally to use the development proxies.

### 4. Start Servora

Optionally load the starter catalog into a development database. The seed command requires a Razorpay test key and preserves existing entries.

```sh
npm run seed:catalog -w urban-company_pj
```

Run each command in a separate terminal.

| Command | Open |
| --- | --- |
| `npm run dev:api` | [Database readiness](http://localhost:3000/api/ready) |
| `npm run dev:web` | [Customer storefront](http://localhost:5173) |
| `npm run dev:provider` | [Provider portal](http://localhost:3200) |
| `npm run dev:admin` | [Admin dashboard](http://localhost:3100) |

If the storefront opens without data, check [API health](http://localhost:3000/api/health), then database readiness. A healthy HTTP server can still have an unavailable database.

## Test a booking

Use separate browser profiles for the customer and provider so their Clerk sessions stay independent.

1. **Provider** · Create a profile, select a trade and service area, then upload sample documents.
2. **Admin** · Review the documents and approve the provider. The provider must then turn on availability and have a trade matching the active service category.
3. **Customer** · Book a matching service and complete Razorpay test checkout.
4. **Provider** · Watch the dashboard for a paid request in the matching PIN. The visible active list polls every 20 seconds. Admins can still assign jobs manually or reassign before work starts.
5. **Provider** · Accept the job once. This triggers a customer confirmation email. At arrival, enter the start code shown in the customer's **My bookings** page.
6. **Customer** · Once the provider requests completion, inspect the work. Share the fresh completion code shown in **My bookings** and sent by email.
7. **Provider** · Enter the completion code. Confirm the job moves to history and the customer can rate the visit.

## Verification

```sh
npm run test:api
node --test frontend/src/lib/*.test.js
npm run lint -w frontend
npm run build:web
npm run build:provider
npm run build:admin
```

The [Postman collections](postman) cover API smoke checks, admin access and uploads. The automated booking tests use fixtures. Repeat the walkthrough with connected test accounts before sharing a hosted demo.

## Deployment

Keep the repository root available to every build so each workspace can import shared packages. For a Render Node service, leave the root directory blank, build with `npm ci`, start with `npm start -w urban-company_pj` and use `/api/ready` as the health check. Use the host's assigned port.

Set production HTTPS origins before starting the API. Follow the [deployment checklist](docs/deployment-readiness.md) for the three web apps, Clerk redirects and webhook configuration.

[Product requirements](docs/PRD.md) · [Design](docs/DESIGN.md) · [UI performance and test results](docs/ui-verification.md)

## Project walkthrough

[Engineering decisions and test evidence](docs/engineering-case-study.md) · [Two-minute demo script](docs/demo-script.md)
