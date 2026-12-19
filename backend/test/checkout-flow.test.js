const assert = require("node:assert/strict");
const test = require("node:test");
const { createPaymentController } = require("../src/controllers/payment.controller");

const id = "507f1f77bcf86cd799439013";
const payload = {
  bookingId: id, razorpay_order_id: "order_test1", razorpay_payment_id: "pay_test2", razorpay_signature: "a".repeat(64),
};

function fixture() {
  const booking = { _id: id, userId: "customer", totalAmount: 348, paymentStatus: "unpaid", status: "pending_payment", bookingNumber: "SV-TEST" };
  const payment = { _id: "payment", bookingId: id, amount: 348, status: "created", gatewayOrderId: "order_test1" };
  const capture = { id: "pay_test2", order_id: "order_test1", amount: 34800, currency: "INR", status: "captured" };
  const sent = [];
  const matches = (row, filter) => Object.entries(filter).every(([key, value]) => row[key] === value);
  const model = (row) => ({
    findOne: (filter) => ({ lean: async () => matches(row, filter) ? { ...row } : null }),
    async findOneAndUpdate(filter, update) {
      if (!matches(row, filter)) return null;
      Object.assign(row, update.$set);
      return { ...row };
    },
  });
  const fakeGateway = { verifySignature: () => true, fetchPayment: async () => ({ ...capture }), fetchOrderPayments: async () => ({ items: [{ ...capture }] }) };
  const bookingModel = model(booking);
  const controller = createPaymentController({
    bookingModel, paymentModel: model(payment), envFor: () => ({ RAZORPAY_KEY_ID: "rzp_test_fake", RAZORPAY_KEY_SECRET: "fixture" }),
    gatewayFor: () => fakeGateway, notify: async (record) => sent.push(record.bookingNumber),
  });
  const request = (body = payload, userId = "customer") => ({ body, user: { _id: userId } });
  const run = (method, req = request()) => controller[method](req, { json: (value) => value });
  return { run, request, booking, payment, capture, sent, bookingModel };
}

test("checkout verification requires ownership and the exact captured payment", async () => {
  const { run, request, booking, capture, sent } = fixture();
  await assert.rejects(run("verify", request(payload, "other")), { code: "BOOKING_NOT_FOUND" });
  capture.status = "authorized";
  await assert.rejects(run("verify"), { code: "PAYMENT_PROCESSING" });
  capture.status = "captured";
  capture.amount = 34900;
  await assert.rejects(run("verify"), { code: "PAYMENT_MISMATCH" });
  assert.equal(booking.paymentStatus, "unpaid");
  assert.deepEqual(sent, []);
});

test("simultaneous callbacks confirm once and send one receipt", async () => {
  const { run, booking, payment, sent } = fixture();
  const [first, second] = await Promise.all([run("verify"), run("verify")]);
  assert.equal(first.payment.status, "paid");
  assert.deepEqual(second, first);
  assert.equal(booking.status, "paid");
  assert.equal(payment.gatewayPaymentId, payload.razorpay_payment_id);
  assert.deepEqual(sent, ["SV-TEST"]);
});

test("reopening a booking reconciles an existing capture and recovers an interrupted write", async () => {
  const { run, request, booking, payment, sent, bookingModel } = fixture();
  const update = bookingModel.findOneAndUpdate;
  bookingModel.findOneAndUpdate = async () => { throw new Error("Write interrupted"); };
  await assert.rejects(run("verify"), /Write interrupted/);
  assert.equal(payment.status, "paid");
  assert.equal(booking.status, "pending_payment");
  bookingModel.findOneAndUpdate = update;
  const result = await run("createOrder", request({ bookingId: id }));
  assert.equal(result.payment.status, "paid");
  assert.deepEqual(sent, ["SV-TEST"]);
  const interrupted = fixture();
  const recovered = await interrupted.run("createOrder", interrupted.request({ bookingId: id }));
  assert.equal(recovered.payment.status, "paid");
});

test("combined checkout refuses a capture for only the first service", async () => {
  const { run, booking, payment, sent } = fixture();
  booking.checkoutSize = 2;
  booking.checkoutTotal = payment.amount = 796;
  await assert.rejects(run("verify"), { code: "PAYMENT_MISMATCH" });
  assert.equal(payment.status, "created");
  assert.deepEqual(sent, []);
});
