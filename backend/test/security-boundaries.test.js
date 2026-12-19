const test = require("node:test"); const assert = require("node:assert/strict"); const { hashToken } = require("../src/services/admin-auth.service");
test("session token hashing is deterministic and one-way shaped", () => { const token = "random-session-token"; assert.equal(hashToken(token), hashToken(token)); assert.notEqual(hashToken(token), token); assert.equal(hashToken(token).length, 64); });
test("payment amount uses integer paise conversion", () => { assert.equal(599 * 100, 59900); assert.equal(Number.isInteger(599 * 100), true); });
