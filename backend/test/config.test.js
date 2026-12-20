const test = require("node:test");
const assert = require("node:assert/strict");
const { loadEnv } = require("../src/config/env");

test("production requires a dedicated booking code secret", () => {
  const production = { ...valid, NODE_ENV: "production", CLIENT_ORIGIN: "https://servora.test", CLERK_SECRET_KEY: "a".repeat(40) };
  for (const key of [undefined, "short", production.CLERK_SECRET_KEY]) {
    assert.throws(() => loadEnv({ ...production, BOOKING_OTP_SECRET: key }),
      error => error.issues.some(issue => issue.path.includes("BOOKING_OTP_SECRET")));
  }
  assert.doesNotThrow(() => loadEnv({ ...production, BOOKING_OTP_SECRET: "b".repeat(64) }));
});

const valid = { MONGO_URI: "mongodb+srv://cluster.example.invalid/servora", SUPER_ADMIN_EMAIL: "admin@servora.test", SUPER_ADMIN_PASSWORD_HASH: "$2b$10$1234567890123456789012", SUPER_ADMIN_TOTP_SECRET: "JBSWY3DPEHPK3PXP" };

test("environment configuration validates required admin credentials", () => {
  const env = loadEnv(valid);
  assert.equal(env.SUPER_ADMIN_EMAIL, "admin@servora.test");
  assert.equal(env.NODE_ENV, "development");
});

test("environment configuration reports missing admin credentials", () => {
  assert.throws(() => loadEnv({}), (error) => error.code === "INVALID_ENV" && error.issues.some((issue) => issue.path.includes("SUPER_ADMIN_EMAIL")));
});
test("production normalizes origin slashes and identifies the invalid variable", () => {
  const env = { ...valid, NODE_ENV: "production", CLIENT_ORIGIN: "https://servora.invalid/",
    CLERK_SECRET_KEY: "test", BOOKING_OTP_SECRET: "a".repeat(64) };
  assert.deepEqual(loadEnv(env).CLIENT_ORIGIN, ["https://servora.invalid"]);
  for (const key of ["CLERK_AUTHORIZED_PARTIES", "CLIENT_ORIGIN"]) {
    for (const value of ["http://localhost:5173", "https://servora.invalid/api", "*"]) {
      assert.throws(() => loadEnv({ ...env, [key]: value }),
        error => error.issues.some(issue => issue.path[0] === key));
    }
  }
});

test("MongoDB requires an explicit URI", () => {
  for (const MONGO_URI of [undefined, "", "https://example.invalid"]) {
    assert.throws(() => loadEnv({ ...valid, MONGO_URI }),
      error => error.code === "INVALID_ENV" && error.issues.some(issue => issue.path[0] === "MONGO_URI"));
  }
  assert.equal(loadEnv(valid).MONGO_URI, valid.MONGO_URI);
});
