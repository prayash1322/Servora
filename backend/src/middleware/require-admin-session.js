const { createAdminAuthService } = require("../services/admin-auth.service");
const AdminSession = require("../models/AdminSession");
const { loadEnv } = require("../config/env");

function getAdminAuth() {
  const env = loadEnv(process.env);
  const diagnose = env.NODE_ENV === "development" && process.env.SERVORA_ADMIN_DIAGNOSTICS === "1";
  return createAdminAuthService({
    sessionModel: AdminSession,
    env,
    onRejected: diagnose ? reason => console.warn("Admin login rejected at check:", reason) : undefined,
  });
}

async function requireAdminSession(req, _res, next) {
  try {
    req.admin = await getAdminAuth().validateSession(req.cookies.servora_admin_session);
    return next();
  } catch (error) { return next(error); }
}

module.exports = { requireAdminSession, getAdminAuth };
