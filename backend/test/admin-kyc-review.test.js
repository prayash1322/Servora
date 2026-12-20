const test = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../src/controllers/admin-provider.controller");
const KycDocument = require("../src/models/KycDocument");
const Provider = require("../src/models/Provider");
const { createImageKitService } = require("../src/services/imagekit.service");

const providerId = "1234567890abcdef12345678";
const documentId = "1234567890abcdef12345679";
const admin = { email: "reviewer@servora.test" };

async function call(handler, options) {
  let payload;
  let error;
  await handler({ admin, ...options }, { set() {}, json(value) { payload = value; } }, (err) => { error = err; });
  return { payload, error };
}

test("KYC list includes review metadata and omits storage references", async (t) => {
  t.mock.method(Provider, "exists", async () => ({ _id: providerId }));
  t.mock.method(KycDocument, "find", () => ({
    sort: () => ({ select: () => ({ lean: async () => [{
      _id: documentId, documentType: "pan", verificationStatus: "pending",
      privatePath: "/servora/kyc/dummy.pdf", imagekitFileId: "private-fixture",
    }] }) }),
  }));
  assert.equal(typeof controller.listDocuments, "function");
  const { payload, error } = await call(controller.listDocuments, { params: { id: providerId } });
  assert.ifError(error);
  assert.deepEqual(JSON.parse(JSON.stringify(payload.documents)), [
    { id: documentId, documentType: "pan", verificationStatus: "pending", isCurrent: true },
  ]);
});

test("a document decision stores its reason and reviewer only for a pending document", async (t) => {
  t.mock.method(KycDocument, "findOneAndUpdate", (filter, update) => {
    assert.deepEqual(filter, { _id: documentId, providerId, verificationStatus: "pending" });
    assert.equal(update.$set.reviewedBy, admin.email);
    assert.equal(update.$set.reviewReason, "Image is unclear");
    return { lean: async () => ({ _id: documentId, documentType: "pan", ...update.$set }) };
  });
  assert.equal(typeof controller.reviewDocument, "function");
  const { payload, error } = await call(controller.reviewDocument, {
    params: { id: providerId, documentId },
    body: { decision: "reject", reason: " Image is unclear " },
  });
  assert.ifError(error);
  assert.equal(payload.document.verificationStatus, "rejected");
  assert.equal(payload.document.reviewReason, "Image is unclear");
});

test("a document decision requires a reason", async () => {
  assert.equal(typeof controller.reviewDocument, "function");
  const { error } = await call(controller.reviewDocument, {
    params: { id: providerId, documentId },
    body: { decision: "approve", reason: "   " },
  });
  assert.equal(error?.code, "REVIEW_REASON_REQUIRED");
});

test("provider approval requires an approved current document", async (t) => {
  t.mock.method(Provider, "findById", () => ({ lean: async () => ({ _id: providerId, verificationStatus: "pending" }) }));
  t.mock.method(KycDocument, "find", () => ({
    sort: () => ({ select: () => ({ lean: async () => [{ _id: documentId, documentType: "pan", verificationStatus: "pending" }] }) }),
  }));
  t.mock.method(Provider, "findOneAndUpdate", () => assert.fail("provider state must remain pending"));
  t.mock.method(Provider, "findByIdAndUpdate", () => assert.fail("provider state must remain pending"));
  const { error } = await call(controller.decide, {
    params: { id: providerId, decision: "approve" },
    body: { reason: "Identity confirmed" },
  });
  assert.equal(error?.code, "KYC_REVIEW_INCOMPLETE");
});

test("provider approval records the approved document IDs and decision reason", async (t) => {
  t.mock.method(Provider, "findById", () => ({ lean: async () => ({ _id: providerId, verificationStatus: "pending" }) }));
  t.mock.method(KycDocument, "find", () => ({
    sort: () => ({ select: () => ({ lean: async () => [
      { _id: documentId, documentType: "pan", verificationStatus: "approved" },
      { _id: "1234567890abcdef12345670", documentType: "pan", verificationStatus: "rejected" },
    ] }) }),
  }));
  t.mock.method(Provider, "findOneAndUpdate", (filter, update) => {
    assert.deepEqual(filter, { _id: providerId, verificationStatus: "pending" });
    assert.deepEqual(update.$set.reviewedDocumentIds, [documentId]);
    assert.deepEqual(update.$unset, { rejectionReason: 1 });
    return { lean: async () => ({ _id: providerId, ...update.$set }) };
  });
  const { payload, error } = await call(controller.decide, {
    params: { id: providerId, decision: "approve" },
    body: { reason: "Reviewed the replacement PAN" },
  });
  assert.ifError(error);
  assert.equal(payload.provider.verificationStatus, "approved");
  assert.equal(payload.provider.isVerified, true);
  assert.equal(payload.provider.reviewReason, "Reviewed the replacement PAN");
});

test("private document retrieval signs the storage request and returns verified media", async (t) => {
  const bytes = Buffer.from("%PDF-1.7\n% fixture");
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url.origin, "https://ik.imagekit.io");
    assert.equal(url.pathname, "/fixture/servora/kyc/dummy.pdf");
    assert.ok(url.searchParams.has("ik-s"));
    assert.ok(url.searchParams.has("ik-t"));
    assert.equal(options.redirect, "error");
    return new Response(bytes);
  });
  const service = createImageKitService({
    IMAGEKIT_PUBLIC_KEY: "public_fixture",
    IMAGEKIT_PRIVATE_KEY: "private_fixture",
    IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/fixture",
  });
  assert.deepEqual(await service.readPrivate("/servora/kyc/dummy.pdf"), { bytes, mime: "application/pdf" });
});

test("private document upload sends a fixed folder and preserves the MIME type through the ImageKit SDK", async (t) => {
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(new URL(url).hostname, "upload.imagekit.io");
    assert.equal(options.method, "POST");
    assert.equal(options.body.get("folder"), "/servora/kyc");
    assert.equal(options.body.get("isPrivateFile"), "true");
    assert.equal(options.body.get("file").type, "application/pdf");
    return Response.json({ fileId: "fixture-file", filePath: "/servora/kyc/dummy.pdf" });
  });
  const service = createImageKitService({
    IMAGEKIT_PRIVATE_KEY: "private_fixture",
    IMAGEKIT_URL_ENDPOINT: "https://ik.imagekit.io/fixture",
  });
  const result = await service.uploadPrivate({ buffer: Buffer.from("%PDF-1.7"), mimetype: "application/pdf" }, "dummy");
  assert.equal(result.fileId, "fixture-file");
});

test("viewing a document queries by both document and provider IDs", async (t) => {
  t.mock.method(KycDocument, "findOne", (filter) => {
    assert.deepEqual(filter, { _id: documentId, providerId });
    return { select: () => ({ lean: async () => null }) };
  });
  const { error } = await call(controller.viewDocument, { params: { id: providerId, documentId } });
  assert.equal(error?.code, "KYC_DOCUMENT_NOT_FOUND");
});

test("admin suspension and restoration require reasons, preserve review and start offline", async t => {
  const provider = { _id: providerId, verificationStatus: "approved", isVerified: true, isAvailable: true };
  const history = [];
  t.mock.method(Provider, "findOneAndUpdate", (filter, update) => ({
    async lean() {
      assert.equal(filter._id, providerId);
      if (filter.verificationStatus !== provider.verificationStatus) return null;
      Object.assign(provider, update.$set);
      if (update.$unset) delete provider.suspensionReason;
      history.push(update.$push.accessHistory);
      return provider;
    },
  }));
  const decide = (decision, reason) => call(controller.decide, {
    params: { id: providerId, decision }, body: { reason },
  });
  assert.equal((await decide("suspend", " ")).error.status, 400);
  assert.equal((await decide("restore", "early")).error.status, 409);
  assert.equal((await decide("suspend", "Review repeated complaints")).payload.status, "suspended");
  assert.equal(provider.isVerified, false);
  assert.equal(provider.isAvailable, false);
  assert.equal(provider.suspensionReason, "Review repeated complaints");
  assert.equal((await decide("suspend", "duplicate")).error.status, 409);
  assert.equal((await decide("restore", "Review finished")).payload.status, "approved");
  assert.equal(provider.isVerified, true);
  assert.equal(provider.isAvailable, false);
  assert.equal(provider.suspensionReason, undefined);
  assert.deepEqual(history.map(entry => entry.action), ["suspend", "restore"]);
  assert.ok(history.every(entry => entry.admin === admin.email && entry.at instanceof Date));
});

test("provider scores only use completed, rated bookings grouped by provider", async t => {
  const Booking = require("../src/models/Booking");
  const ratings = require("../src/services/provider-ratings");
  t.mock.method(Booking, "aggregate", async pipeline => {
    assert.deepEqual(pipeline[0].$match, { providerId, status: "completed", rating: { $gte: 1, $lte: 5 } });
    assert.equal(pipeline[1].$sort.updatedAt, -1);
    assert.equal(pipeline[2].$group._id, "$providerId");
    assert.equal(pipeline[2].$group.latest.$firstN.n, 5);
    return [{ _id: providerId, average: 4.5, count: 2, latest: [4, 5] }];
  });
  assert.deepEqual((await ratings([providerId])).get(providerId), { average: 4.5, count: 2, latest: [4, 5] });
});
