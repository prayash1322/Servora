const test = require("node:test"); const assert = require("node:assert/strict"); const { createBookingLifecycle } = require("../src/services/booking-lifecycle.service");
const bookingStore = require("../test-fixtures/booking-store");
function doc(item) { return { ...item, save: async function save() { return this; } }; }
test("booking lifecycle refuses unpaid assignment and unverified provider", async () => { const service = createBookingLifecycle({ bookingModel: { findById: async () => doc({ paymentStatus: "unpaid", status: "pending_payment" }) }, providerModel: { findById: async () => null } }); await assert.rejects(() => service.assign({ bookingId: "b", providerId: "p", actorId: "a" }), { code: "BOOKING_NOT_ASSIGNABLE" }); });
test("booking lifecycle generates a six-digit OTP and hashes it", () => { const service = createBookingLifecycle({ bookingModel: {}, providerModel: {} }); const result = service.createOtp(); assert.match(result.value, /^\d{6}$/); assert.notEqual(result.value, result.hash); });
test("booking lifecycle rejects an incorrect start OTP", async () => { const booking = { _id: "b", providerId: "p", status: "on_the_way", startOtpHash: "expected", startOtpExpiresAt: new Date("2099-01-01") }; const service = createBookingLifecycle({ bookingModel: bookingStore([booking]), providerModel: {} }); await assert.rejects(() => service.start({ bookingId: "b", providerId: "p", code: "000000" }), { code: "START_OTP_INVALID" }); });
test("booking lifecycle consumes a valid start OTP exactly once", async () => {
  const code = "123456";
  const { hash } = require("../src/services/booking-lifecycle.service");
  const booking = { _id: "b", providerId: "p", status: "on_the_way", startOtpHash: hash(code), startOtpExpiresAt: new Date("2099-01-01") };
  const service = createBookingLifecycle({ bookingModel: bookingStore([booking]), providerModel: {} });
  const attempts = await Promise.allSettled([1, 2].map(() => service.start({ bookingId: "b", providerId: "p", code })));
  assert.equal(attempts.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(attempts.find((result) => result.status === "rejected").reason.code, "START_OTP_INVALID");
  assert.equal(booking.startOtpHash, undefined);
  assert.equal(booking.statusHistory.length, 1);
});

test("assignment preserves start-code validity and completion gets a fresh code after the work", async () => {
  let clock = new Date("2026-12-11T03:00:00.000Z");
  const provider = { _id: "profile-1", verificationStatus: "approved", isVerified: true };
  const booking = doc({ _id: "job-1", paymentStatus: "paid", status: "paid", slotDate: "2026-12-13" });
  const service = createBookingLifecycle({ bookingModel: bookingStore([booking]), providerModel: { findById: async () => provider }, now: () => clock, otpSecret: "test-booking-secret" });
  await service.assign({ bookingId: booking._id, providerId: provider._id, actorId: "ops" });
  assert.equal(booking.startOtpExpiresAt.toISOString(), "2026-12-13T18:30:00.000Z");
  const startCode = service.customerCode(booking).code;
  assert.match(startCode, /^\d{6}$/);
  assert.equal(booking.completionOtpNonce, undefined);
  clock = new Date("2026-12-13T05:00:00.000Z");
  await service.accept({ bookingId: booking._id, providerId: provider._id });
  await service.start({ bookingId: booking._id, providerId: provider._id, code: startCode });
  assert.equal(service.customerCode(booking), null);
  assert.equal(booking.completionOtpExpiresAt, undefined);
  clock = new Date("2026-12-13T09:00:00.000Z");
  await assert.rejects(() => service.complete({ bookingId: booking._id, providerId: provider._id, code: startCode }), { code: "COMPLETION_OTP_INVALID" });
  await service.requestCompletion({ bookingId: booking._id, providerId: provider._id });
  assert.equal(booking.completionOtpExpiresAt.toISOString(), "2026-12-13T09:30:00.000Z");
  const completionCode = service.customerCode(booking).code;
  assert.notEqual(completionCode, startCode);
  await service.complete({ bookingId: booking._id, providerId: provider._id, code: completionCode });
  assert.equal(booking.status, "completed");
  assert.equal(booking.completionOtpHash, undefined);
  assert.equal(service.customerCode(booking), null);
});
