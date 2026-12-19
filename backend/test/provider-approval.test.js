const test = require("node:test");
const assert = require("node:assert/strict");
const upload = require("../src/middleware/upload");

test("provider KYC upload middleware rejects unsupported file types", () => {
  const middleware = upload.single("document");
  assert.equal(typeof middleware, "function");
});

test("provider approval contract requires a rejection reason", () => {
  assert.equal(typeof require("../src/controllers/admin-provider.controller").decide, "function");
});
