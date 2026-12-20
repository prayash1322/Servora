const crypto = require("node:crypto");
const HttpError = require("../utils/http-error");

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const otp = () => String(crypto.randomInt(100000, 1000000));
const dayMs = 24 * 60 * 60 * 1000;

function startDeadline(slotDate, now, otpTtlMs) {
  const scheduledMidnight = /^\d{4}-\d{2}-\d{2}$/.test(slotDate ?? "")
    ? Date.parse(`${slotDate}T00:00:00+05:30`)
    : NaN;
  return new Date(Math.max(now.getTime() + otpTtlMs, Number.isFinite(scheduledMidnight) ? scheduledMidnight + dayMs : 0));
}

function createBookingLifecycle({ bookingModel, providerModel, now = () => new Date(), otpTtlMs = 30 * 60 * 1000, otpSecret } ) {
  function deriveCode(id, stage, nonce) {
    const secret = otpSecret ?? (process.env.BOOKING_OTP_SECRET || process.env.CLERK_SECRET_KEY);
    if (!secret) throw new HttpError(503, "BOOKING_CODES_UNAVAILABLE", "Booking codes are temporarily unavailable");
    const digest = crypto.createHmac("sha256", secret)
      .update(JSON.stringify(["servora-booking-otp-v1", String(id), stage, nonce]))
      .digest();
    return String(digest.readUInt32BE(0) % 1000000).padStart(6, "0");
  }

  function customerCode(booking) {
    const stage = { assigned: "start", on_the_way: "start", awaiting_completion_otp: "completion" }[booking.status];
    if (!stage) return null;
    const nonce = booking[`${stage}OtpNonce`];
    const expiresAt = booking[`${stage}OtpExpiresAt`];
    if (!nonce || !expiresAt || expiresAt <= now()) return null;
    return { stage, code: deriveCode(booking._id, stage, nonce), expiresAt };
  }

  function transition(where, status, actorId, at, { set, unset, assign = false } = {}) {
    const event = { status, actorId, at };
    return bookingModel.findOneAndUpdate(where, {
      $set: { ...set, status },
      $push: { statusHistory: assign ? { $each: [{ ...event, status: "assigned" }, event] } : event },
      ...(unset ? { $unset: { ...unset, ...(status === "completed" ? { slotKey: 1 } : {}) } } : {}),
    }, { returnDocument: "after", runValidators: true });
  }

  async function confirmOtp({ bookingId, providerId, code }, stage) {
    const starting = stage === "start";
    const error = new HttpError(409, starting ? "START_OTP_INVALID" : "COMPLETION_OTP_INVALID",
      starting ? "The start code is incorrect, expired, or this job has already moved on"
        : "The completion code is incorrect, expired, or this job has already moved on");
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw error;

    const at = now();
    const state = starting ? "on_the_way" : "awaiting_completion_otp";
    const otpHash = `${stage}OtpHash`;
    const nonce = `${stage}OtpNonce`;
    const expiresAt = `${stage}OtpExpiresAt`;
    const existing = await bookingModel.findById(bookingId);
    if (!existing || String(existing.providerId) !== String(providerId) || existing.status !== state) throw error;
    const expected = existing[nonce] && deriveCode(existing._id, stage, existing[nonce]);
    // Previously assigned jobs may still have a start code from their original email.
    if (expected ? !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code)) : !starting || existing[otpHash] !== hash(code)) {
      throw error;
    }
    const booking = await transition({
      _id: bookingId,
      providerId,
      status: state,
      ...(expected ? { [nonce]: existing[nonce] } : { [otpHash]: hash(code) }),
      [expiresAt]: { $gt: at },
    }, starting ? "in_progress" : "completed", String(providerId), at, {
      unset: { [otpHash]: 1, [expiresAt]: 1, ...(starting ? {} : { [nonce]: 1, startOtpNonce: 1 }) },
    });
    if (!booking) throw error;
    return booking;
  }

  return {
    async assign({ bookingId, providerId, actorId, previousProviderId }) {
      const booking = await bookingModel.findById(bookingId);
      const reassign = Boolean(previousProviderId);
      const expected = reassign ? ["assigned", "on_the_way"] : ["paid"];
      if (!booking || booking.paymentStatus !== "paid" || !expected.includes(booking.status)
        || (reassign && (String(booking.providerId) !== previousProviderId || previousProviderId === providerId))) {
        throw new HttpError(409, "BOOKING_NOT_ASSIGNABLE", "Booking must be paid before assignment");
      }
      const provider = await providerModel.findById(providerId);
      if (!provider || provider.verificationStatus !== "approved" || !provider.isVerified) {
        throw new HttpError(409, "PROVIDER_NOT_VERIFIED", "Provider is not verified");
      }
      if (booking.address?.pinCode && Array.isArray(provider.servicePinCodes) && !provider.servicePinCodes.includes(booking.address.pinCode)) {
        throw new HttpError(409, "PROVIDER_OUT_OF_AREA", "Provider does not serve this area");
      }

      const at = now();
      const startOtpNonce = crypto.randomBytes(16).toString("hex");
      deriveCode(booking._id, "start", startOtpNonce);
      const updated = await transition({ _id: bookingId, status: booking.status, paymentStatus: "paid", providerId: previousProviderId || null },
        "assigned", actorId, at, {
          set: {
            providerId: provider._id,
            startOtpNonce,
            startOtpExpiresAt: startDeadline(booking.slotDate, at, otpTtlMs),
          },
          unset: { startOtpHash: 1, completionOtpHash: 1, completionOtpNonce: 1, completionOtpExpiresAt: 1 },
        });
      if (!updated) throw new HttpError(409, "BOOKING_NOT_ASSIGNABLE", "Booking is no longer available for assignment");
      return updated;
    },

    async claim({ bookingId, providerId, filter }) {
      const unavailable = new HttpError(409, "JOB_UNAVAILABLE", "This job is no longer available.");
      if (!filter) throw unavailable;
      const at = now();
      const slot = await bookingModel.findOne({ ...filter, _id: bookingId }).select("slotDate").lean();
      if (!slot) throw unavailable;
      const startOtpNonce = crypto.randomBytes(16).toString("hex");
      deriveCode(bookingId, "start", startOtpNonce);
      const booking = await transition({ ...filter, _id: bookingId, slotDate: slot.slotDate },
        "on_the_way", String(providerId), at, {
          assign: true,
          set: { providerId, startOtpNonce, startOtpExpiresAt: startDeadline(slot.slotDate, at, otpTtlMs) },
        });
      if (!booking) throw unavailable;
      return booking;
    },

    async accept({ bookingId, providerId }) {
      const booking = await transition({ _id: bookingId, providerId, status: "assigned" }, "on_the_way", String(providerId), now());
      if (!booking) throw new HttpError(409, "JOB_NOT_ACCEPTABLE", "This job is no longer available to accept");
      return booking;
    },

    start: (input) => confirmOtp(input, "start"),
    async requestCompletion({ bookingId, providerId }) {
      const at = now();
      const current = await bookingModel.findById(bookingId);
      const retry = current?.status === "awaiting_completion_otp" && current.completionOtpExpiresAt <= at;
      const error = new HttpError(409, "COMPLETION_CODE_NOT_AVAILABLE", "A completion code can be requested after starting work or when the previous code expires");
      if (!current || String(current.providerId) !== String(providerId) || (!retry && current.status !== "in_progress")) throw error;
      const previousCodes = [
        current.startOtpNonce && deriveCode(current._id, "start", current.startOtpNonce),
        current.completionOtpNonce && deriveCode(current._id, "completion", current.completionOtpNonce),
      ];
      let completionOtpNonce;
      let code;
      do {
        completionOtpNonce = crypto.randomBytes(16).toString("hex");
        code = deriveCode(current._id, "completion", completionOtpNonce);
      } while (previousCodes.includes(code));
      const booking = await transition({
        _id: bookingId,
        providerId,
        status: current.status,
        ...(retry ? { completionOtpNonce: current.completionOtpNonce, completionOtpExpiresAt: { $lte: at } } : {}),
      }, "awaiting_completion_otp", String(providerId), at, {
        set: { completionOtpNonce, completionOtpExpiresAt: new Date(at.getTime() + otpTtlMs) },
        unset: { completionOtpHash: 1 },
      });
      if (!booking) throw error;
      return { booking, code };
    },
    complete: (input) => confirmOtp(input, "completion"),
    customerCode,
    createOtp: () => { const value = otp(); return { value, hash: hash(value) }; },
  };
}

module.exports = { createBookingLifecycle, hash };
