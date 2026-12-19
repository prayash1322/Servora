const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const { verifySync } = require("otplib");
const HttpError = require("../utils/http-error");

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

function createAdminAuthService({ sessionModel, env, onRejected, now = () => new Date() }) {
  async function authenticate({ email, password, totpCode, userAgent, ip }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    // A bcrypt comparison can straddle the end of the current TOTP interval.
    const receivedAt = now();
    const denied = reason => {
      onRejected?.(reason);
      return new HttpError(401, "INVALID_ADMIN_CREDENTIALS", "Invalid admin credentials");
    };
    const passwordMatch = await bcrypt.compare(password || "", env.SUPER_ADMIN_PASSWORD_HASH);
    if (normalizedEmail !== env.SUPER_ADMIN_EMAIL.toLowerCase()) throw denied("email");
    if (!passwordMatch) throw denied("password");
    if (!/^\d{6}$/.test(totpCode ?? "")) throw denied("authenticator");
    const match = verifySync({ token: totpCode, secret: env.SUPER_ADMIN_TOTP_SECRET, epoch: Math.floor(receivedAt.getTime() / 1000) });
    if (!match.valid) throw denied("authenticator");
    const issuedAt = now();

    const rawToken = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(issuedAt.getTime() + env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000);
    const authenticatorStep = `${normalizedEmail}:${match.timeStep}`;
    try {
      await sessionModel.create({ tokenHash: hashToken(rawToken), authenticatorStep, email: env.SUPER_ADMIN_EMAIL, userAgent, ip, expiresAt });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.authenticatorStep) throw denied("already used");
      throw error;
    }
    return { token: rawToken, expiresAt, email: env.SUPER_ADMIN_EMAIL };
  }

  async function validateSession(rawToken) {
    if (!rawToken) throw new HttpError(401, "ADMIN_SESSION_REQUIRED", "Admin session required");
    const session = await sessionModel.findOne({ tokenHash: hashToken(rawToken), revokedAt: null });
    if (!session || session.expiresAt <= now()) throw new HttpError(401, "ADMIN_SESSION_INVALID", "Admin session is invalid or expired");
    return { email: session.email, sessionId: session._id };
  }

  async function revokeSession(rawToken) {
    if (!rawToken) return;
    await sessionModel.updateOne({ tokenHash: hashToken(rawToken), revokedAt: null }, { $set: { revokedAt: now() } });
  }

  return { authenticate, validateSession, revokeSession, hashToken };
}

module.exports = { createAdminAuthService, hashToken };
