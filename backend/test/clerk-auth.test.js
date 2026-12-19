const test = require("node:test");
const assert = require("node:assert/strict");
const { createClerkAuthMiddleware } = require("../src/middleware/require-clerk-auth");

function req(authorization) { return { get(name) { return name === "authorization" ? authorization : undefined; } }; }
test("Clerk middleware rejects missing and invalid bearer tokens", async () => {
  const middleware = createClerkAuthMiddleware({ verify: async () => { throw new Error("bad"); } });
  await new Promise((resolve) => middleware(req(), {}, (error) => { assert.equal(error.code, "CLERK_TOKEN_REQUIRED"); resolve(); }));
  await new Promise((resolve) => middleware(req("Bearer invalid"), {}, (error) => { assert.equal(error.code, "CLERK_TOKEN_INVALID"); resolve(); }));
});

test("Clerk middleware reads verified session claims from the SDK result", async () => {
  const middleware = createClerkAuthMiddleware({ verify: async (token) => ({ sub: token, sid: "sess_test" }) }); const request = req("Bearer user_123");
  await new Promise((resolve) => middleware(request, {}, (error) => { assert.ifError(error); assert.equal(request.clerkUserId, "user_123"); resolve(); }));
});

test("Clerk middleware requires a browser party from the configured allowlist", async () => {
  const middleware = createClerkAuthMiddleware({
    authorizedParties: ["https://servora.test"],
    verify: async (_token, { authorizedParties }) => {
      assert.deepEqual(authorizedParties, ["https://servora.test"]);
      return { sub: "user_test", sid: "sess_test", azp: "https://other.test" };
    },
  });
  await new Promise((resolve) => middleware(req("Bearer demo"), {}, (error) => {
    assert.equal(error.code, "CLERK_TOKEN_INVALID");
    resolve();
  }));
});
