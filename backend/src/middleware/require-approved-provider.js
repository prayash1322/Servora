const Provider = require("../models/Provider");
const HttpError = require("../utils/http-error");

module.exports = async function requireApprovedProvider(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  const provider = await Provider.findOne({
    userId: req.user._id, verificationStatus: "approved", isVerified: true,
  }).select("_id tradeCategory skills servicePinCodes verificationStatus isVerified isAvailable").lean();
  if (!provider) throw new HttpError(403, "PROVIDER_NOT_VERIFIED", "Provider approval is required to access jobs");
  req.provider = provider;
  req.providerId = provider._id;
  next();
};
