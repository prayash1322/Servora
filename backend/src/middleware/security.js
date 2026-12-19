const { rateLimit } = require("express-rate-limit");
const HttpError = require("../utils/http-error");

function rejectMongoKeys(value, path = "body") {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new HttpError(400, "INVALID_INPUT", `Invalid key in ${path}`);
    }
    rejectMongoKeys(child, path);
  }
}

function createSecurityMiddleware({ limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: "draft-8", legacyHeaders: false }) } = {}) {
  return {
    sanitize(req, _res, next) {
      try { rejectMongoKeys(req.body); rejectMongoKeys(req.query, "query"); rejectMongoKeys(req.params, "params"); return next(); } catch (error) { return next(error); }
    },
    headers(_req, res, next) {
      res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("X-Frame-Options", "DENY"); res.setHeader("Referrer-Policy", "no-referrer"); res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()"); res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"); if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains"); return next();
    },
    limiter,
  };
}

module.exports = { createSecurityMiddleware, rejectMongoKeys };
