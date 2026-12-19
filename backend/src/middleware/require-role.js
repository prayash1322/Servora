const User = require("../models/User");
const HttpError = require("../utils/http-error");

function requireRole(...roles) {
  return async (req, _res, next) => {
    try {
      const user = await User.findOne({ clerkUserId: req.clerkUserId }).lean();
      if (!user) throw new HttpError(403, "PROFILE_REQUIRED", "Servora profile is required");
      if (user.status !== "active") throw new HttpError(403, "USER_SUSPENDED", "This account is suspended");
      if (!roles.includes(user.role)) throw new HttpError(403, "ROLE_FORBIDDEN", "This role cannot access the resource");
      req.user = user;
      return next();
    } catch (error) { return next(error); }
  };
}

module.exports = requireRole;
