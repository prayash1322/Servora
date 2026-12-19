const { verifyToken } = require("@clerk/backend");
const { loadEnv } = require("../config/env");
const HttpError = require("../utils/http-error");

function createClerkAuthMiddleware({ verify = verifyToken, secretKey, authorizedParties }) {
  return async (req, _res, next) => {
    try {
      const header = req.get("authorization") || "";
      const token = header.startsWith("Bearer ") ? header.slice(7) : null;
      if (!token) throw new HttpError(401, "CLERK_TOKEN_REQUIRED", "Clerk bearer token required");
      const claims = await verify(token, { secretKey, authorizedParties });
      if (!claims?.sub || typeof claims.sid !== "string" || !claims.sid || claims.sts === "pending"
        || (authorizedParties && !authorizedParties.includes(claims.azp))) {
        throw new HttpError(401, "CLERK_TOKEN_INVALID", "Clerk token is invalid");
      }
      req.clerkUserId = claims.sub;
      req.clerkClaims = claims;
      return next();
    } catch (error) { return next(error.status ? error : new HttpError(401, "CLERK_TOKEN_INVALID", "Clerk token is invalid")); }
  };
}

function requireClerkAuth(req, res, next) {
  const env = loadEnv();
  const authorizedParties = env.CLERK_AUTHORIZED_PARTIES ?? (env.NODE_ENV === "production" ? env.CLIENT_ORIGIN : undefined);
  return createClerkAuthMiddleware({ secretKey: env.CLERK_SECRET_KEY, authorizedParties })(req, res, next);
}

module.exports = { createClerkAuthMiddleware, requireClerkAuth };
