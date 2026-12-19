const mongoose = require("mongoose");
const bookingSchema = new mongoose.Schema({
  bookingNumber: { type: String, required: true, unique: true, index: true }, userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true }, serviceSnapshot: { title: String, basePrice: Number, inspectionFee: Number, warrantyDays: Number }, address: { label: String, line1: String, city: String, pinCode: String }, slotDate: { type: String, required: true }, slotTime: { type: String, required: true }, baseAmount: { type: Number, required: true }, inspectionFee: { type: Number, required: true }, totalAmount: { type: Number, required: true }, status: { type: String, enum: ["pending_payment", "paid", "assigned", "on_the_way", "in_progress", "awaiting_completion_otp", "quote_pending", "completed", "cancelled"], default: "pending_payment", index: true }, paymentStatus: { type: String, enum: ["unpaid", "paid", "failed", "refunded"], default: "unpaid" }, providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", default: null }, warrantyValidUntil: Date, startOtpHash: String, startOtpNonce: String, startOtpExpiresAt: Date, completionOtpHash: String, completionOtpNonce: String, completionOtpExpiresAt: Date, extraQuote: { status: { type: String, enum: ["none", "pending", "approved", "rejected"], default: "none" }, items: [{ name: String, amount: Number }], total: { type: Number, default: 0 }, note: String }, statusHistory: [{ status: String, actorId: String, at: Date }],
}, { timestamps: true });
bookingSchema.index({ providerId: 1, createdAt: -1, _id: -1 });
bookingSchema.index({ userId: 1, createdAt: -1, _id: -1 });
bookingSchema.index({ createdAt: -1, _id: -1 });
bookingSchema.add({
  checkoutRequestId: String, checkoutStartedAt: Date, checkoutId: mongoose.Schema.Types.ObjectId,
  rating: { type: Number, min:1, max:5 }, coupon: String, discount: Number, checkoutTotal: Number, checkoutSize: Number, slotKey: String, holdUntil: Date, orderingUntil: Date,
});
bookingSchema.index({ checkoutId: 1 });
bookingSchema.index({ slotKey: 1 }, { unique: true, partialFilterExpression: { slotKey: { $type: "string" } } });
bookingSchema.index({ userId: 1, checkoutRequestId: 1 }, {
  unique: true, partialFilterExpression: { checkoutRequestId: { $type: "string" } },
});
module.exports = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
