const mongoose = require("mongoose");

const providerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  tradeCategory: { type: String, required: true, trim: true },
  skills: [{ type: String, trim: true }],
  experienceYears: { type: Number, min: 0, max: 80 },
  servicePinCodes: [{ type: String, trim: true }],
  verificationStatus: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending", index: true },
  rejectionReason: { type: String, maxlength: 500 },
  reviewReason: { type: String, maxlength: 500 },
  reviewedDocumentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "KycDocument" }],
  isVerified: { type: Boolean, default: false },
  isAvailable: { type: Boolean, default: false },
  suspensionReason: { type: String, maxlength: 500 },
  accessHistory: [{ action: { type: String, enum: ["suspend", "restore"] },
    reason: String, admin: String, at: Date }],
  ratingSummary: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
  reviewedBy: { type: String },
  reviewedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.models.Provider || mongoose.model("Provider", providerSchema);
