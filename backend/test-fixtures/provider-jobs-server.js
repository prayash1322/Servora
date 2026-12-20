const express = require("express");
const Booking = require("../src/models/Booking");
const Provider = require("../src/models/Provider");
const User = require("../src/models/User");
const errorHandler = require("../src/middleware/error-handler");
const { createProviderJobsRouter } = require("../src/routes/provider-jobs.routes");
const { createCustomerBookingRouter } = require("../src/routes/customer-booking.routes");
const { createAdminBookingsRouter } = require("../src/routes/admin-bookings.routes");
const bookingStore = require("./booking-store");

async function providerJobsFixture(override = (object, method, value) => { object[method] = value; }) {
  const provider = { _id: "507f1f77bcf86cd799439011", userId: "user-1", verificationStatus: "approved", isVerified: true, isAvailable: true, tradeCategory: "Plumbing" };
  const other = { ...provider, _id: "507f1f77bcf86cd799439012", userId: "user-2" };
  const job = {
    _id: "507f1f77bcf86cd799439013", bookingNumber: "SV-3001", serviceSnapshot: { title: "Kitchen tap repair" },
    userId: "customer-1", slotDate: new Date().toISOString().slice(0, 10), slotTime: "10:00 AM", paymentStatus: "paid", status: "paid",
    address: { line1: "12 Example Road", city: "Surat", pinCode: "395007" }, totalAmount: 499,
  };
  const store = bookingStore([job, {
    ...job, _id: "507f1f77bcf86cd799439014", bookingNumber: "SV-3002", userId: "customer-2", status: "assigned", providerId: other._id,
  }]);
  for (const [key, method] of Object.entries(store)) override(Booking, key, method);
  const users = ["user-1", "user-2", "user-3", "customer-1", "customer-2"].map((_id) => ({
    _id, role: _id.startsWith("customer") ? "customer" : "provider", status: "active",
  }));
  override(User, "findOne", ({ clerkUserId }) => {
    const user = users.find(({ _id }) => _id === clerkUserId);
    return { lean: async () => user, then: (resolve) => resolve(user) };
  });
  override(Provider, "findById", async (id) => [provider, other].find((row) => row._id === id));
  override(Provider, "findOne", ({ userId, verificationStatus, isVerified }) => ({
    select: () => ({ lean: async () => [provider, other].find((row) =>
      row.userId === userId && row.verificationStatus === verificationStatus && row.isVerified === isVerified) }),
  }));
  const messages = [];
  let now = Date.now();
  const lifecycleOptions = { otpSecret: "provider-jobs-fixture", now: () => new Date(now) };
  const notify = async (booking, method, details = {}) => {
    messages.push({ userId: booking.userId, method, ...details });
    return "submitted";
  };
  const authenticate = (req, res, next) => {
    const accounts = {
      "Bearer provider-browser-fixture": "user-1", "Bearer another-provider-fixture": "user-2", "Bearer pending-provider-fixture": "user-3",
      "Bearer customer-browser-fixture": "customer-1", "Bearer another-customer-fixture": "customer-2",
    };
    req.clerkUserId = accounts[req.get("authorization")];
    if (!req.clerkUserId) return res.sendStatus(401);
    next();
  };
  const app = express();
  app.use(express.json());
  app.use("/api/provider/jobs", createProviderJobsRouter({ authenticate, lifecycleOptions, notify }));
  app.use("/api/bookings", createCustomerBookingRouter({ authenticate, lifecycleOptions }));
  app.use("/api/admin/bookings", createAdminBookingsRouter({
    lifecycleOptions, notify,
    authenticate(req, res, next) {
      if (req.get("authorization") !== "Bearer admin-browser-fixture") return res.sendStatus(401);
      req.admin = { email: "admin@servora.test" };
      next();
    },
  }));
  app.get("/api/me", (_req, res) => res.json({ user: { role: "provider" } }));
  app.get("/api/providers/me", (_req, res) => res.json({ provider, documents: [] }));
  app.use(errorHandler);
  return { app, job, provider, other, providerId: provider._id, messages, advanceTime: (ms) => { now += ms; } };
}

if (require.main === module) {
  providerJobsFixture().then(({ app }) => {
    app.listen(Number(process.argv[2] ?? 3213), "127.0.0.1");
  }).catch((error) => { console.error(error); process.exitCode = 1; });
}

module.exports = providerJobsFixture;
