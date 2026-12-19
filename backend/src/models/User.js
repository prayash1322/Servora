const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  clerkUserId: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  name: { type: String, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 30 },
  role: { type: String, enum: ["customer", "provider"], default: "customer", index: true },
  status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
}, { timestamps: true });

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
