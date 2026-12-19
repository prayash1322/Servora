const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  title: String, percent: Number, startsAt: Date, endsAt: Date, limit: Number,
  serviceId: String, enabled: Boolean, used: { type: Number, default: 0 },
  customers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });
module.exports = mongoose.model("Offer", schema);
