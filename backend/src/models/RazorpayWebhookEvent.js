const mongoose = require("mongoose");
const schema = new mongoose.Schema({ eventId: { type: String, required: true, unique: true, index: true }, eventType: String, receivedAt: { type: Date, default: Date.now } }, { timestamps: true });
module.exports = mongoose.models.RazorpayWebhookEvent || mongoose.model("RazorpayWebhookEvent", schema);
