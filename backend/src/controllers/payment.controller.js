const mongoose = require("mongoose");
const { z } = require("zod");
const { loadEnv } = require("../config/env");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const RazorpayWebhookEvent = require("../models/RazorpayWebhookEvent");
const { claimWebhookEvent } = require("../services/webhook-events.service");
const { createRazorpayService } = require("../services/razorpay.service");
const { sendBookingEmail } = require("../services/resend.service");
const HttpError = require("../utils/http-error");

const bookingIdSchema = z.string().refine((value) => mongoose.isObjectIdOrHexString(value));
const verifySchema = z.object({
  bookingId: bookingIdSchema,
  razorpay_order_id: z.string().regex(/^order_[a-z0-9]+$/i),
  razorpay_payment_id: z.string().regex(/^pay_[a-z0-9]+$/i),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});
const payable = { status: "pending_payment", paymentStatus: "unpaid" };
const total = booking => booking.checkoutTotal ?? booking.totalAmount;
const toPaise = (amount) => Math.round(amount * 100);

function createPaymentController({
  bookingModel = Booking, paymentModel = Payment, eventModel = RazorpayWebhookEvent,
  envFor = () => loadEnv(process.env), gatewayFor = createRazorpayService, notify = sendBookingEmail,
} = {}) {
  async function ownedBooking(id, userId) {
    const booking = await bookingModel.findOne({ _id: id, userId }).lean();
    if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
    if (booking.checkoutId && String(booking.checkoutId) !== String(booking._id)) return ownedBooking(booking.checkoutId, userId);
    return booking;
  }

  function gateway(env) {
    if (!env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") || !env.RAZORPAY_KEY_SECRET) {
      throw new HttpError(503, "PAYMENT_UNAVAILABLE", "Razorpay test checkout is unavailable");
    }
    return gatewayFor(env);
  }

  async function settle(booking, payment, paymentId) {
    const recorded = await paymentModel.findOneAndUpdate({
      _id: payment._id, status: "created", gatewayOrderId: payment.gatewayOrderId,
    }, { $set: { status: "paid", gatewayPaymentId: paymentId, verifiedAt: new Date() } }, { returnDocument: "after" });
    const paid = recorded || await paymentModel.findOne({ _id: payment._id, status: "paid", gatewayPaymentId: paymentId }).lean();
    if (!paid) throw new HttpError(409, "PAYMENT_STATE_CHANGED", "Payment status has changed. Refresh the booking.");
    const update = {
      $set: { status: "paid", paymentStatus: "paid" },
      $push: { statusHistory: { status: "paid", actorId: "razorpay", at: new Date() } },
    };
    const confirmed = booking.checkoutSize > 1 ? await mongoose.connection.transaction(async session => {
      const changed = await bookingModel.updateMany({ checkoutId: booking._id, userId: booking.userId, ...payable }, update, { session });
      if (!changed.modifiedCount) return null;
      if (changed.modifiedCount !== booking.checkoutSize) throw new HttpError(409, "CHECKOUT_CHANGED", "Payment requires review.");
      return bookingModel.findById(booking._id).session(session).lean();
    }) : await bookingModel.findOneAndUpdate({ _id: booking._id, ...payable }, update, { returnDocument: "after" });
    if (confirmed) await notify(confirmed, "sendPaymentReceipt", { amount: total(confirmed) });
    return confirmed || await ownedBooking(booking._id, booking.userId);
  }

  function assertCaptured(booking, payment, entity) {
    if (!entity || entity.order_id !== payment.gatewayOrderId || entity.currency !== "INR" ||
        entity.amount !== toPaise(payment.amount) || entity.amount !== toPaise(total(booking)) ||
        typeof entity.id !== "string") {
      throw new HttpError(409, "PAYMENT_MISMATCH", "Payment details don’t match this booking");
    }
    if (entity.status !== "captured") {
      throw new HttpError(409, "PAYMENT_PROCESSING", "Payment is still processing. Check its status before trying again.");
    }
  }

  function confirmedResponse(res, booking) {
    return res.json({ payment: { status: booking.paymentStatus }, booking: { id: booking._id, bookingNumber: booking.bookingNumber, status: booking.status } });
  }

  return {
    async createOrder(req, res) {
      const id = bookingIdSchema.safeParse(req.body?.bookingId);
      if (!id.success) throw new HttpError(400, "BOOKING_INVALID", "Choose a valid booking");
      const booking = await ownedBooking(id.data, req.user._id);
      if (booking.paymentStatus === "paid") return confirmedResponse(res, booking);
      const amount = toPaise(total(booking));
      if (booking.status !== payable.status || booking.paymentStatus !== payable.paymentStatus || !Number.isSafeInteger(amount) || amount <= 0) {
        throw new HttpError(409, "BOOKING_NOT_PAYABLE", "This booking is no longer open for payment");
      }
      const env = envFor();
      const razorpay = gateway(env);
      let payment = await paymentModel.findOne({ bookingId: booking._id }).lean();
      if (!payment) {
        const now = new Date();
        const lease = new Date(now.getTime() + 60000);
        const locked = await bookingModel.findOneAndUpdate({ _id: booking._id, ...payable,
          $and: [{ $or: [{ orderingUntil: null }, { orderingUntil: { $lte: now } }] },
            { $or: [{ holdUntil: null }, { holdUntil: { $gt: now } }] }] },
          { $set: { orderingUntil: lease } });
        if (!locked) throw new HttpError(409, "CHECKOUT_BUSY", "Refresh your bookings before retrying payment.");
        try {
          const existing = await paymentModel.findOne({ bookingId: booking._id }).lean();
          if (existing) throw new HttpError(409, "CHECKOUT_BUSY", "Payment already started. Refresh and try again.");
          const order = await razorpay.createOrder({ amount, currency: "INR", receipt: booking.bookingNumber });
          payment = await paymentModel.findOneAndUpdate({ bookingId: booking._id }, {
            $setOnInsert: { userId: booking.userId, gatewayOrderId: order.id, amount: total(booking), status: "created" },
          }, { upsert: true, returnDocument: "after" }).lean();
        } catch (error) {
          if (error?.code !== 11000) throw error;
          payment = await paymentModel.findOne({ bookingId: booking._id }).lean();
        } finally {
          await bookingModel.updateOne({ _id: booking._id, orderingUntil: lease }, { $unset: { orderingUntil: 1 } });
        }
      } else if (payment.status === "paid") {
        return confirmedResponse(res, await settle(booking, payment, payment.gatewayPaymentId));
      } else {
        const { items } = await razorpay.fetchOrderPayments(payment.gatewayOrderId);
        const captured = items.find((item) => item.status === "captured");
        if (captured) {
          assertCaptured(booking, payment, captured);
          return confirmedResponse(res, await settle(booking, payment, captured.id));
        }
        if (items.some((item) => item.status === "authorized")) {
          throw new HttpError(409, "PAYMENT_PROCESSING", "Payment is still processing. Check again in a moment.");
        }
      }
      if (toPaise(payment.amount) !== amount) throw new HttpError(409, "PAYMENT_MISMATCH", "Refresh the checkout amount.");
      const checkout = booking.checkoutId ? await mongoose.connection.transaction(async session => {
        const current = await bookingModel.findById(booking._id).session(session).lean();
        await require("../services/offer.service").claim(current, session);
        const result = await bookingModel.updateMany({ checkoutId: booking._id, userId: booking.userId, ...payable,
          $or: [{ checkoutStartedAt: { $ne: null } }, { holdUntil: { $gt: new Date() } }] },
          { $set: { checkoutStartedAt: new Date() } }, { session });
        if (result.matchedCount !== booking.checkoutSize) throw new HttpError(409, "CHECKOUT_EXPIRED", "This reservation expired. Choose your appointments again.");
        return true;
      }) : await bookingModel.findOneAndUpdate({ _id: booking._id, ...payable },
        { $set: { checkoutStartedAt: new Date() } });
      if (!checkout) throw new HttpError(409, "BOOKING_NOT_PAYABLE", "This booking is no longer open for payment");
      return res.json({ order: { id: payment.gatewayOrderId, amount, currency: "INR", keyId: env.RAZORPAY_KEY_ID } });
    },

    async verify(req, res) {
      const result = verifySchema.safeParse(req.body);
      if (!result.success) throw new HttpError(400, "PAYMENT_INVALID", "Payment details could not be verified");
      const { bookingId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = result.data;
      const booking = await ownedBooking(bookingId, req.user._id);
      const payment = await paymentModel.findOne({ bookingId: booking._id, gatewayOrderId: orderId }).lean();
      if (!payment || booking.status === "cancelled") throw new HttpError(400, "PAYMENT_INVALID", "Payment details could not be verified");
      const razorpay = gateway(envFor());
      if (!razorpay.verifySignature({ orderId: payment.gatewayOrderId, paymentId, signature })) {
        throw new HttpError(400, "PAYMENT_SIGNATURE_INVALID", "Payment details could not be verified");
      }
      if (booking.paymentStatus === "paid" && payment.gatewayPaymentId === paymentId) return confirmedResponse(res, booking);
      const captured = await razorpay.fetchPayment(paymentId);
      assertCaptured(booking, payment, captured);
      if (captured.id !== paymentId) throw new HttpError(409, "PAYMENT_MISMATCH", "Payment details don’t match this booking");
      return confirmedResponse(res, await settle(booking, payment, paymentId));
    },

    async webhook(req, res) {
      const env = envFor();
      const signature = req.get("x-razorpay-signature");
      if (!env.RAZORPAY_WEBHOOK_SECRET || !signature || !Buffer.isBuffer(req.body) ||
          !gateway(env).verifyWebhook(req.body, signature)) {
        throw new HttpError(400, "WEBHOOK_SIGNATURE_INVALID", "Webhook signature is invalid");
      }
      let event;
      try { event = JSON.parse(req.body.toString("utf8")); } catch { throw new HttpError(400, "WEBHOOK_INVALID_JSON", "Webhook payload is invalid"); }
      const eventId = req.get("x-razorpay-event-id");
      if (eventId && await eventModel.exists({ eventId })) return res.json({ received: true, duplicate: true });
      const entity = event?.payload?.payment?.entity;
      if (event?.event === "payment.captured" && typeof entity?.order_id === "string") {
        const payment = await paymentModel.findOne({ gatewayOrderId: entity.order_id }).lean();
        const booking = payment && await bookingModel.findById(payment.bookingId).lean();
        if (booking && booking.status !== "cancelled") {
          assertCaptured(booking, payment, entity);
          await settle(booking, payment, entity.id);
        }
      }
      await claimWebhookEvent({ eventModel })(eventId, event?.event);
      return res.json({ received: true });
    },
  };
}

module.exports = { ...createPaymentController(), createPaymentController };
