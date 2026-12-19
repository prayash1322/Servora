# Provider workspace

Copy `.env.example` to `.env.local` and set the same public Clerk key used with the Servora API. Run `npm run dev:provider` from the repo root. The workspace uses port 3200 and forwards development API requests to port 3000.

For deployment, route `/api` to the backend on the same origin. A separate API origin also needs a backend CORS configuration that allows the provider app. Only the Clerk publishable key belongs in the Vite environment.

Providers sign in through Clerk, save their service profile, upload verification documents, and check the latest review status for each document type. Approved, verified providers can change their booking availability.
