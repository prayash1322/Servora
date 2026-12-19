function publicBooking(booking) {
  if (!booking) return booking;
  const value = typeof booking.toObject === "function" ? booking.toObject() : { ...booking };
  delete value.startOtpHash;
  delete value.completionOtpHash;
  delete value.startOtpNonce;
  delete value.completionOtpNonce;
  delete value.checkoutRequestId;
  if (value.status) value.canCancel = value.status === "pending_payment" && value.paymentStatus === "unpaid" && !value.checkoutStartedAt;
  delete value.slotKey;
  delete value.orderingUntil;
  delete value.checkoutStartedAt;
  return value;
}
module.exports = publicBooking;
