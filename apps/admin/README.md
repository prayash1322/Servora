# Servora Operations

Run `npm install` at the repository root. Start Express with `npm run dev:api` and the Next.js app with `npm run dev:admin`. Open http://localhost:3100. The API defaults to http://localhost:3000/api in development.

For Vercel, create a project with `apps/admin` as its root directory and the Next.js preset. Set `ADMIN_APP_ORIGIN` to the project's HTTPS address, such as `https://your-project.vercel.app`, and `ADMIN_API_BASE_URL` to the deployed Express API including the `/api` suffix. Use a stable address for sign-in. An equivalent Cloudflare Workers deployment needs a Next.js runtime adapter. The admin app requires a server runtime for its API route.

The pending provider queue opens first. Expand an application to see its KYC documents and open a private preview in a new tab. Each document approval or rejection records a reason, reviewer and timestamp. To approve the provider, approve the latest upload for each submitted document type first. Provider decisions also record a reason.

The admin app forwards KYC requests to Express. The API checks the admin session and resolves each file by provider and document ID. It reads from ImageKit using a short-lived signed URL on the server and sends the preview with caching disabled.

The wave grid, liquid button, and flip text are from the supplied [VengeanceUI registry](https://github.com/Ashutoshx7/VengeanceUI). The wordmark was cropped from the project owner's supplied image.
