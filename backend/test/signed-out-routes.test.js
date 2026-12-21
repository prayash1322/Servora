const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("signed-out requests cannot reach protected operations", async t => {
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: "mongodb://db.invalid/servora",
    SUPER_ADMIN_EMAIL: "admin@servora.test",
    SUPER_ADMIN_PASSWORD_HASH: "unused-password-hash-in-this-test",
    SUPER_ADMIN_TOTP_SECRET: "unused-totp-secret-in-this-test",
    CLERK_SECRET_KEY: "sk_test_fixture",
  });
  const app = require("../src/app");
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  await t.test("platform probes do not consume the API quota", async () => {
    const base = `http://127.0.0.1:${server.address().port}/api`;
    for (const [path, status] of [["health", 200], ["ready", 503], ["me", 401]]) {
      const response = await fetch(`${base}/${path}`);
      assert.equal(response.status, status, path);
      assert.equal(response.headers.has("ratelimit"), path === "me", path);
      await response.text();
    }
  });
  const routes = {
    GET: [
      "admin/auth/me", "admin/overview", "admin/providers", "admin/providers/id/documents",
      "admin/providers/id/documents/doc/content", "admin/catalog/services", "admin/catalog/offers",
      "me", "providers/me", "provider/jobs", "bookings", "bookings/last-address",
      "bookings/id", "bookings/id/codes",
    ],
    POST: [
      "admin/auth/logout", "admin/catalog/services", "admin/catalog/categories",
      "admin/catalog/offers", "admin/catalog/offers/status", "me/ensure", "me/sync",
      "providers/profile", "providers/kyc", "provider/jobs/id/start",
      "provider/jobs/id/request-completion", "provider/jobs/id/complete",
      "bookings", "bookings/id/rating", "payments/create-order", "payments/verify", "quotes/provider/id",
    ],
    PATCH: [
      "admin/providers/id/approve", "admin/providers/id/suspend", "admin/providers/id/restore", "admin/providers/id/documents/doc", "admin/bookings/id/assign",
      "admin/catalog/services/id/pricing", "admin/catalog/services/id/status",
      "providers/availability", "provider/jobs/id/claim", "provider/jobs/id/accept", "bookings/id/cancel", "quotes/customer/id",
    ],
  };
  for (const [method, paths] of Object.entries(routes)) {
    for (const path of paths) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, { method });
      assert.equal(response.status, 401, `${method} ${path}`);
      await response.text();
    }
  }
});
