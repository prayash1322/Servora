const { z } = require("zod");
const { getAdminAuth } = require("../middleware/require-admin-session");
const { loadEnv } = require("../config/env");
const HttpError = require("../utils/http-error");

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1), totpCode: z.string().regex(/^\d{6}$/) });

function cookieOptions(env) { return { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV !== "development", maxAge: env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000, path: "/" }; }

async function login(req, res, next) {
  try {
    const input = loginSchema.safeParse(req.body);
    if (!input.success) throw new HttpError(400, "ADMIN_LOGIN_INVALID", "Check the email, password and six-digit authenticator code.");
    const env = loadEnv(process.env);
    const result = await getAdminAuth().authenticate({ ...input.data, userAgent: req.get("user-agent"), ip: req.ip });
    res.cookie("servora_admin_session", result.token, cookieOptions(env));
    return res.json({ admin: { email: result.email }, expiresAt: result.expiresAt });
  } catch (error) { return next(error); }
}

async function logout(req, res, next) {
  try {
    await getAdminAuth().revokeSession(req.cookies.servora_admin_session);
    const { maxAge: _maxAge, ...options } = cookieOptions(loadEnv());
    res.clearCookie("servora_admin_session", options);
    return res.status(204).send();
  } catch (error) { return next(error); }
}

function me(req, res) { return res.json({ admin: { email: req.admin.email } }); }

module.exports = { login, logout, me, cookieOptions };
