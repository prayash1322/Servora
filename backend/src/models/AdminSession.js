const mongoose = require("mongoose");

const adminSessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true },
  authenticatorStep: { type: String, unique: true, sparse: true },
  userAgent: { type: String, maxlength: 500 },
  ip: { type: String, maxlength: 100 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  revokedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.models.AdminSession || mongoose.model("AdminSession", adminSessionSchema);
