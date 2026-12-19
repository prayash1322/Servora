const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { generateSecret, generateSync } = require("otplib");
const { createAdminAuthService } = require("../src/services/admin-auth.service");
const { cookieOptions } = require("../src/controllers/admin-auth.controller");

const env = { NODE_ENV: "test", SUPER_ADMIN_EMAIL: "admin@servora.test", SUPER_ADMIN_PASSWORD_HASH: bcrypt.hashSync("correct horse battery", 4), SUPER_ADMIN_TOTP_SECRET: generateSecret(), ADMIN_SESSION_TTL_MINUTES: 15 };
function model() { const rows = []; return { rows, async create(item) { if (rows.some((row) => row.authenticatorStep === item.authenticatorStep)) throw Object.assign(new Error("Duplicate step"), { code: 11000, keyPattern: { authenticatorStep: 1 } }); const saved = { revokedAt: null, ...item, _id: "session-1" }; rows.push(saved); return saved; }, async findOne(query) { return rows.find((row) => row.tokenHash === query.tokenHash && row.revokedAt === query.revokedAt) || null; }, async updateOne(query, update) { const row = rows.find((item) => item.tokenHash === query.tokenHash && item.revokedAt === query.revokedAt); if (row) row.revokedAt = update.$set.revokedAt; } }; }

test("admin auth requires password and current TOTP, then stores only a token hash", async () => {
  const sessions = model(); const service = createAdminAuthService({ sessionModel: sessions, env });
  const result = await service.authenticate({ email: env.SUPER_ADMIN_EMAIL, password: "correct horse battery", totpCode: generateSync({ secret: env.SUPER_ADMIN_TOTP_SECRET }), ip: "127.0.0.1" });
  assert.ok(result.token); assert.equal(sessions.rows[0].tokenHash.length, 64); assert.equal(sessions.rows[0].tokenHash.includes(result.token), false);
  await assert.rejects(() => service.authenticate({ email: env.SUPER_ADMIN_EMAIL, password: "wrong", totpCode: "000000" }), { code: "INVALID_ADMIN_CREDENTIALS" });
});

test("admin sessions expire and can be revoked", async () => {
  const sessions = model(); let current = new Date("2026-01-01T00:00:00Z"); const service = createAdminAuthService({ sessionModel: sessions, env, now: () => current });
  const credentials = () => ({ email: env.SUPER_ADMIN_EMAIL, password: "correct horse battery", totpCode: generateSync({ secret: env.SUPER_ADMIN_TOTP_SECRET, epoch: current.getTime() / 1000 }) });
  const result = await service.authenticate(credentials());
  assert.equal((await service.validateSession(result.token)).email, env.SUPER_ADMIN_EMAIL);
  await service.revokeSession(result.token); await assert.rejects(() => service.validateSession(result.token), { code: "ADMIN_SESSION_INVALID" });
  await assert.rejects(() => service.authenticate(credentials()), { code: "INVALID_ADMIN_CREDENTIALS" });
  current = new Date("2026-01-01T00:00:30Z");
  const second = await service.authenticate(credentials()); current = new Date("2026-01-01T01:00:00Z"); await assert.rejects(() => service.validateSession(second.token), { code: "ADMIN_SESSION_INVALID" });
});

test("admin sign-in only stores a session for a verified authenticator code", async () => {
  const sessions = model();
  const service = createAdminAuthService({ sessionModel: sessions, env });
  const currentCode = generateSync({ secret: env.SUPER_ADMIN_TOTP_SECRET });
  const expiredOrIncorrectCode = currentCode === "000000" ? "111111" : "000000";

  await assert.rejects(() => service.authenticate({
    email: env.SUPER_ADMIN_EMAIL,
    password: "correct horse battery",
    totpCode: expiredOrIncorrectCode,
  }), { code: "INVALID_ADMIN_CREDENTIALS" });
  assert.equal(sessions.rows.length, 0);
});

test("secure cookie is disabled only for development", () => { assert.equal(cookieOptions({ NODE_ENV: "development", ADMIN_SESSION_TTL_MINUTES: 15 }).secure, false); assert.equal(cookieOptions({ NODE_ENV: "test", ADMIN_SESSION_TTL_MINUTES: 15 }).secure, true); assert.equal(cookieOptions({ NODE_ENV: "production", ADMIN_SESSION_TTL_MINUTES: 15 }).secure, true); });

test("login checks the code at request time and keeps rejection details server-side", async () => {
  const sessions = model();
  const rejected = [];
  const at = new Date("2026-01-01T00:00:29.900Z");
  const after = new Date("2026-01-01T00:00:30.100Z");
  let clock = at;
  const service = createAdminAuthService({
    sessionModel: sessions, env, now: () => clock, onRejected: reason => rejected.push(reason),
  });
  const credentials = { email: env.SUPER_ADMIN_EMAIL, password: "correct horse battery",
    totpCode: generateSync({ secret: env.SUPER_ADMIN_TOTP_SECRET, epoch: Math.floor(at.getTime()/1000) }) };
  const denied = { code: "INVALID_ADMIN_CREDENTIALS", message: "Invalid admin credentials" };
  await assert.rejects(service.authenticate({...credentials,email:"other@servora.test"}), denied);
  await assert.rejects(service.authenticate({...credentials,password:"invalid"}), denied);
  await assert.rejects(service.authenticate({...credentials,totpCode:"no"}), denied);
  const request = service.authenticate(credentials);
  clock = after;
  await request;
  clock = at;
  await assert.rejects(service.authenticate(credentials), denied);
  assert.deepEqual(rejected, ["email", "password", "authenticator", "already used"]);
  assert.equal(sessions.rows.length, 1);
});
