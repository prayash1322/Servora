const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const app = require("../src/app");
const AdminSession = require("../src/models/AdminSession");
const Provider = require("../src/models/Provider");
const Booking = require("../src/models/Booking");
const Payment = require("../src/models/Payment");
const User = require("../src/models/User");
const { hashToken } = require("../src/services/admin-auth.service");
const { dashboardWeek } = require("../src/utils/dashboard-week");

function mockRows(t, model, rows, filter, sort, limit, fields) {
  t.mock.method(model, "find", (actualFilter) => {
    assert.deepEqual(actualFilter, filter);
    const query = {
      select(actualFields) { assert.equal(actualFields, fields); return this; },
      sort(actualSort) { assert.deepEqual(actualSort, sort); return this; },
      limit(actualLimit) { assert.equal(actualLimit, limit); return this; },
      populate(path, field) {
        assert.equal(model, Payment);
        assert.deepEqual([path, field], ["bookingId", "bookingNumber"]);
        return this;
      },
      async lean() { return rows; },
    };
    return query;
  });
}

test("admin overview requires a session and returns bounded, private operational summaries", async (t) => {
  process.env.MONGO_URI = "mongodb://db.invalid/servora";
  process.env.SUPER_ADMIN_EMAIL = "admin@servora.test";
  process.env.SUPER_ADMIN_PASSWORD_HASH = "unused-password-hash-in-this-test";
  process.env.SUPER_ADMIN_TOTP_SECRET = "unused-totp-secret-in-this-test";
  const token = "dummy-overview-session";
  const at = "2026-12-11T04:00:00.000Z";
  const today = dashboardWeek().dates.at(-1);
  const session = t.mock.method(AdminSession, "findOne", async (filter) => {
    if (filter.tokenHash !== hashToken(token)) return null;
    assert.equal(filter.revokedAt, null);
    return { email: "admin@servora.test", expiresAt: new Date(Date.now() + 60000) };
  });
  const pending = { verificationStatus: "pending" };
  const providerCount = t.mock.method(Provider, "countDocuments", async (filter) => {
    if (filter.verificationStatus === "approved") {
      assert.equal(filter.isVerified, true);
      return 4;
    }
    assert.deepEqual(filter, pending);
    return 12;
  });
  t.mock.method(Booking, "countDocuments", async (filter) => {
    assert.deepEqual(filter, { status: "paid", paymentStatus: "paid", providerId: null });
    return 7;
  });
  t.mock.method(Payment, "countDocuments", async (filter) => {
    assert.deepEqual(filter, { status: "created" });
    return 3;
  });
  t.mock.method(User, "aggregate", async () => [{ _id: "customer", count: 21 }, { _id: "provider", count: 9 }]);
  t.mock.method(Booking, "aggregate", async (pipeline) => pipeline[0].$match
    ? [{ _id: today, value: 8 }] : [{ _id: "paid", count: 7 }, { _id: "completed", count: 12 }]);
  t.mock.method(Payment, "aggregate", async (pipeline) => pipeline[0].$match.verifiedAt
    ? [{ _id: today, value: 420 }] : [{ _id: null, amount: 1200, count: 3 }]);
  mockRows(t, User, [{ _id: "u1", name: "Sam", email: "private", role: "customer", createdAt: at }],
    undefined, { createdAt: -1, _id: -1 }, 5, "name email role createdAt");
  mockRows(t, Provider, [{ _id: "provider-1", tradeCategory: "Electrical", createdAt: at, reviewReason: "private" }],
    pending, { createdAt: 1, _id: 1 }, 5, "tradeCategory createdAt");
  mockRows(t, Booking, [{ bookingNumber: "SV-0123", serviceSnapshot: { title: "Fan installation" },
    slotDate: "2026-12-12", slotTime: "10:00", status: "paid", startOtpHash: "private", createdAt: at }],
    undefined, { createdAt: -1, _id: -1 }, 8, "bookingNumber serviceSnapshot.title slotDate slotTime status createdAt providerId");
  mockRows(t, Payment, [{ _id: "payment-1", bookingId: null, amount: 349, status: "failed", updatedAt: at, signature: "private" }],
    undefined, { updatedAt: -1, _id: -1 }, 8, "bookingId amount status updatedAt");

  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/api/admin/overview`;
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await fetch(url, { headers: { Cookie: "servora_admin_session=invalid" } })).status, 401);
  assert.equal(session.mock.callCount(), 1);
  assert.equal(providerCount.mock.callCount(), 0);
  const response = await fetch(url, { headers: { Cookie: `servora_admin_session=${token}` } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const result = await response.json();
  const expectedDays = (value) => dashboardWeek().dates.map((date) => ({ date, value: date === today ? value : 0 }));
  assert.deepEqual(result, {
    users: { total: 30, customers: 21, providers: 9, recent: [{ id: "u1", displayName: "Sam", role: "customer", createdAt: at }] },
    providers: { pendingCount: 12, verifiedCount: 4, oldest: [{ id: "provider-1", trade: "Electrical", submittedAt: at }] },
    bookings: { assignmentCount: 7, total: 19, completedCount: 12, daily: expectedDays(8),
      recent: [{ bookingNumber: "SV-0123", service: "Fan installation", slotDate: "2026-12-12", slotTime: "10:00", status: "paid", createdAt: at }] },
    payments: { openOrderCount: 3, paidCount: 3, paidInr: 1200, daily: expectedDays(420),
      recent: [{ id: "payment-1", bookingNumber: null, amountInr: 349, status: "failed", updatedAt: at }] },
  });
});

test("booking chart window starts at midnight in India", () => {
  const week = dashboardWeek(new Date("2026-12-11T19:00:00Z"));
  assert.equal(week.from.toISOString(), "2026-12-05T18:30:00.000Z");
  assert.equal(week.dates.at(-1), "2026-12-12");
});
