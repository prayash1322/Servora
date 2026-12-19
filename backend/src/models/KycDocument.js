const mongoose = require("mongoose");

const kycDocumentSchema = new mongoose.Schema({
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true, index: true },
  documentType: { type: String, enum: ["aadhaar", "pan", "trade_certificate", "police_verification"], required: true },
  imagekitFileId: { type: String, required: true },
  privatePath: { type: String, required: true },
  verificationStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  reviewReason: { type: String, maxlength: 500 },
  reviewedBy: String,
  reviewedAt: Date,
}, { timestamps: true });

module.exports = mongoose.models.KycDocument || mongoose.model("KycDocument", kycDocumentSchema);
