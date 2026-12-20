const test = require("node:test");
const assert = require("node:assert/strict");
const Provider = require("../src/models/Provider");
const KycDocument = require("../src/models/KycDocument");
const User = require("../src/models/User");
const Booking = require("../src/models/Booking");
const { clerkClient } = require("@clerk/express");
const { me } = require("../src/controllers/provider.controller");
const { syncProfile, ensureProfile } = require("../src/controllers/me.controller");

test("sign-in sync imports verified users once and preserves existing profiles", async (t) => {
  process.env.CLERK_SECRET_KEY = "sk_test_provider_fixture";
  let profile;
  t.mock.method(User, "findOne", async () => profile);
  const account = { firstName: "Sam", createdAt: Date.now(), unsafeMetadata: { signupRole: "admin" },
    primaryEmailAddress: { emailAddress: "sam@example.com", verification: { status: "verified" } } };
  const lookup = t.mock.method(clerkClient.users, "getUser", async () => account);
  t.mock.method(User, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(filter.clerkUserId, "signed-in");
    assert.equal(options.upsert, true);
    return { status: "active", ...update.$setOnInsert };
  });
  const run = () => ensureProfile({ clerkUserId: "signed-in" }, { json({ user }) { profile = user; } }, e => { throw e; });
  await run();
  assert.equal(profile.role, "customer");
  assert.equal(profile.name, "Sam");
  profile.status = "suspended";
  await assert.rejects(run, { status: 403, code: "USER_SUSPENDED" });
  assert.equal(lookup.mock.callCount(), 1);
  assert.equal(profile.status, "suspended");
  profile = null;
  account.unsafeMetadata.signupRole = "provider";
  await run();
  assert.equal(profile.role, "provider");
  profile = null;
  account.primaryEmailAddress.verification.status = "unverified";
  await assert.rejects(run, { code: "VERIFIED_EMAIL_REQUIRED" });
});

test("provider workspace scopes the profile and document summaries to the signed-in provider", async (t) => {
  const profile = { _id: "profile-1", tradeCategory: "Plumbing" };
  t.mock.method(Provider, "findOne", (filter) => {
    assert.deepEqual(filter, { userId: "user-1" });
    return { select(fields) {
      assert.doesNotMatch(fields, /reviewedBy|privatePath/);
      return { lean: async () => profile };
    } };
  });
  const documents = [{ documentType: "pan", verificationStatus: "pending" }];
  t.mock.method(KycDocument, "aggregate", async (pipeline) => {
    assert.deepEqual(pipeline[0], { $match: { providerId: profile._id } });
    assert.deepEqual(pipeline[1], { $sort: { createdAt: -1, _id: -1 } });
    assert.deepEqual(Object.keys(pipeline.at(-1).$project), ["_id", "documentType", "verificationStatus", "reviewReason"]);
    return documents;
  });
  let payload;
  await me({ user: { _id: "user-1" } }, {
    set(name, value) { assert.deepEqual([name, value], ["Cache-Control", "private, no-store"]); return this; },
    json(value) { payload = value; },
  }, (error) => assert.fail(error));
  assert.deepEqual(payload.provider, profile);
  assert.deepEqual(payload.documents, documents);
  assert.deepEqual(payload.jobs.recent, []);
  assert.equal(payload.jobs.daily.length, 7);
});

test("verified provider jobs are read only for the provider profile and project safe fields", async (t) => {
  const profile = { _id: "profile-5", verificationStatus: "approved", isVerified: true };
  t.mock.method(Provider, "findOne", () => ({ select: () => ({ lean: async () => profile }) }));
  t.mock.method(KycDocument, "aggregate", async () => []);
  t.mock.method(Booking, "countDocuments", async (filter) => {
    assert.equal(filter.providerId, profile._id);
    return 1;
  });
  t.mock.method(Booking, "aggregate", async (pipeline) => {
    assert.equal(pipeline[0].$match.providerId, profile._id);
    return [];
  });
  t.mock.method(Booking, "find", (filter) => {
    assert.deepEqual(filter, { providerId: profile._id });
    return {
      select(fields) { assert.doesNotMatch(fields, /address|userId|Otp/); return this; },
      sort() { return this; }, limit(value) { assert.equal(value, 8); return this; },
      async lean() { return [{ bookingNumber: "SV-1", status: "assigned", startOtpHash: "private" }]; },
    };
  });
  let payload;
  await me({ user: { _id: "user-1" } }, {
    set() { return this; },
    json(value) { payload = value; },
  }, (error) => assert.fail(error));
  assert.equal(payload.jobs.active, 1);
  assert.equal(payload.jobs.recent[0].bookingNumber, "SV-1");
  assert.equal(payload.jobs.recent[0].startOtpHash, undefined);
});

test("first provider sync resolves verified primary email without a custom token claim", async (t) => {
  process.env.CLERK_SECRET_KEY = "sk_test_provider_fixture";
  t.mock.method(User, "findOne", async () => null);
  const clerkUser = t.mock.method(clerkClient.users, "getUser", async (id) => {
    assert.equal(id, "user_from_clerk");
    return { createdAt: Date.now(), unsafeMetadata: { signupRole: "provider" }, primaryEmailAddress: { emailAddress: "provider@servora.test", verification: { status: "verified" } } };
  });
  t.mock.method(User, "findOneAndUpdate", async (_query, { $setOnInsert }) => ({ status: "active", ...$setOnInsert }));
  let response;
  await syncProfile({ clerkUserId: "user_from_clerk", clerkClaims: {}, body: { role: "provider" } }, {
    status(code) { assert.equal(code, 201); return this; },
    json(value) { response = value; },
  }, (error) => assert.fail(error));
  assert.equal(clerkUser.mock.callCount(), 1);
  assert.equal(response.user.email, "provider@servora.test");
  assert.equal(response.user.role, "provider");
});

test("providers cannot change to customer through profile sync", async t => {
  t.mock.method(User, "findOne", async () => ({ role: "provider", status: "active" }));
  await assert.rejects(syncProfile({
    clerkUserId: "provider", body: { role: "customer" },
  }, {}, error => { throw error; }), { status: 403, code: "ROLE_FORBIDDEN" });
});

test("customer operations reject active providers", async t => {
  const requireRole = require("../src/middleware/require-role");
  t.mock.method(User, "findOne", () => ({ lean: async () => ({ role: "provider", status: "active" }) }));
  const error = await new Promise(resolve => requireRole("customer")({ clerkUserId: "provider" }, {}, resolve));
  assert.equal(error.status, 403);
  assert.equal(error.code, "ROLE_FORBIDDEN");
});

test("customer profiles cannot opt into provider access through sync", async t => {
  t.mock.method(User, "findOne", async () => ({ role: "customer", status: "active" }));
  await assert.rejects(syncProfile({ clerkUserId: "customer", body: { role: "provider" } },
    {}, error => { throw error; }), { status: 403, code: "ROLE_FORBIDDEN" });
});

test("provider quotes require an approved profile and use its assignment ID", async t => {
  const approved = require("../src/middleware/require-approved-provider");
  const { addQuote } = require("../src/controllers/quote.controller");
  const req = { user: { _id: "account" }, params: { id: "0123456789abcdef01234567" },
    body: { items: [{ name: "Parts", amount: 50 }] } };
  let profile = null;
  t.mock.method(Provider, "findOne", filter => {
    assert.deepEqual(filter, { userId: "account", verificationStatus: "approved", isVerified: true });
    return { select: () => ({ lean: async () => profile }) };
  });
  const check = () => approved(req, { set() {} }, () => {});
  await assert.rejects(check, { status: 403, code: "PROVIDER_NOT_VERIFIED" });
  profile = { _id: "approved-profile" };
  await check();
  t.mock.method(Booking, "findOne", async filter => {
    assert.deepEqual(filter, { _id: req.params.id, providerId: profile._id, status: "in_progress" });
    return null;
  });
  await assert.rejects(addQuote(req, {}, error => { throw error; }), { status: 404 });
});
