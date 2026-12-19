const mongoose = require("mongoose");
const paymentSchema = new mongoose.Schema({ bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true }, userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, gatewayOrderId: String, gatewayPaymentId: { type: String, unique: true, sparse: true }, amount: { type: Number, required: true }, signature: String, status: { type: String, enum: ["created", "paid", "failed", "refunded"], default: "created" }, verifiedAt: Date }, { timestamps: true });
paymentSchema.index({ status: 1, verifiedAt: 1 });
paymentSchema.index({ updatedAt: -1, _id: -1 });
module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
