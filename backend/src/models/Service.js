const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, trim: true },
  slug: { type: String, required: true, trim: true },
  categorySlug: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  imageUrl: String,
  basePrice: { type: Number, required: true, min: 0 },
  inspectionFee: { type: Number, required: true, min: 0 },
  estimatedMins: { type: Number, required: true, min: 1 },
  warrantyDays: { type: Number, required: true, min: 0 },
  inclusions: [{ type: String }],
  exclusions: [{ type: String }],
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.models.Service || mongoose.model("Service", serviceSchema);
