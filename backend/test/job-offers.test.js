const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const { offerFilter } = require("../src/services/job-offers");
const { createBookingLifecycle } = require("../src/services/booking-lifecycle.service");
const bookingStore = require("../test-fixtures/booking-store");
const Category = require("../src/models/Category");
const Service = require("../src/models/Service");
const Provider = require("../src/models/Provider");
const User = require("../src/models/User");

const now = () => new Date("2027-01-01T05:30:00Z");
const provider = { verificationStatus: "approved", isAvailable: true, isVerified: true,
  servicePinCodes: ["395009"], tradeCategory: "Electrician" };
const query = rows => ({ select: () => ({ lean: async () => rows }) });
function catalog(t) {
  t.mock.method(Category, "find", () => query([{ name: "Electrical", slug: "electrical" }]));
  t.mock.method(Service, "distinct", async (_, filter) => {
    assert.deepEqual(filter.categorySlug.$in, ["electrical"]);
    return ["fan"];
  });
}

test("area search and coverage exclude suspended users and expose no provider details", async t => {
  catalog(t);
  t.mock.method(Provider, "find", filter => {
    assert.deepEqual(filter, { servicePinCodes: "395009", verificationStatus: "approved", isAvailable: true, isVerified: true });
    return query([{ userId: "worker", tradeCategory: "Electician" }]);
  });
  let active = false;
  t.mock.method(User, "distinct", async (_, filter) => {
    assert.equal(filter.role, "provider");
    assert.equal(filter.status, "active");
    return active ? ["worker"] : [];
  });
  const server = express().use(require("../src/routes/location.routes")).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const get = path => fetch("http://127.0.0.1:" + server.address().port + path);
  for (const q of ["adajan", "395009"]) {
    const { locations } = await (await get("/search?q=" + q)).json();
    assert.ok(locations.some(l => l.area === "Adajan" && l.pinCode === "395009"));
  }
  assert.equal((await get("/availability?pinCode=wrong")).status, 400);
  const path = "/availability?pinCode=395009";
  assert.deepEqual((await (await get(path)).json()).categorySlugs, []);
  active = true;
  const result = await (await get(path)).json();
  assert.deepEqual(Object.keys(result).sort(), ["areas", "categorySlugs"]);
  assert.deepEqual(result.categorySlugs, ["electrical"]);
});

test("only matching paid future offers can be claimed once and reassignment rotates the start nonce", async t => {
  catalog(t);
  for (const override of [{ isAvailable: false }, { isVerified: false }, { verificationStatus: "pending" },
    { tradeCategory: "Plumber" }, { servicePinCodes: [] }]) {
    assert.equal(await offerFilter({ ...provider, ...override }, now()), null);
  }
  const filter = await offerFilter(provider, now());
  const job = { _id: "job", status: "paid", paymentStatus: "paid", serviceId: "fan",
    address: { pinCode: "395009" }, slotDate: "2027-01-01", slotTime: "12:00 pm to 1:00 pm" };
  for (const override of [{ paymentStatus: "pending" }, { serviceId: "tap" }, { address: { pinCode: "395005" } },
    { slotTime: "10:00 am to 11:00 am" }, { providerId: "someone" }]) {
    assert.equal(await bookingStore([{ ...job, ...override }]).findOne(filter).lean(), undefined);
  }
  const bookingModel = bookingStore([job]);
  const lifecycle = createBookingLifecycle({ bookingModel, now, otpSecret: "test-only",
    providerModel: { findById: async id => ({ ...provider, _id: id }) } });
  const results = await Promise.allSettled(["a", "b"].map(providerId =>
    lifecycle.claim({ bookingId: "job", providerId, filter })));
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "rejected").reason.code, "JOB_UNAVAILABLE");
  assert.equal(await bookingModel.findOne(filter).lean(), undefined);
  const oldNonce = job.startOtpNonce;
  const oldCode = lifecycle.customerCode(job).code;
  const previousProviderId = job.providerId;
  const request = { bookingId: "job", previousProviderId, providerId: "c", actorId: "admin" };
  await lifecycle.assign(request);
  assert.notEqual(job.startOtpNonce, oldNonce);
  await assert.rejects(lifecycle.assign(request), { code: "BOOKING_NOT_ASSIGNABLE" });
  await lifecycle.accept({ bookingId: "job", providerId: "c" });
  await assert.rejects(lifecycle.start({ bookingId: "job", providerId: previousProviderId, code: oldCode }), { code: "START_OTP_INVALID" });
  await lifecycle.start({ bookingId: "job", providerId: "c", code: lifecycle.customerCode(job).code });
  assert.equal(job.status, "in_progress");
});

test("job feed hides addresses and only the successful claim sends a confirmation", async t => {
  catalog(t);
  const fixture = require("../test-fixtures/provider-jobs-server");
  const { app, job, provider: first, other, messages } = await fixture(t.mock.method.bind(t.mock));
  for (const worker of [first, other]) Object.assign(worker, provider);
  Object.assign(job, { serviceId: "fan", slotDate: "2099-01-01", address: { pinCode: "395009", line1: "Private" } });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/provider/jobs";
  const request = (account, claim = false) => fetch(url + (claim ? "/" + job._id + "/claim" : ""), {
    method: claim ? "PATCH" : "GET", headers: { Authorization: "Bearer " + account + "-fixture" },
  });
  const list = async account => (await (await request(account)).json()).jobs.find(j => j.id === job._id);
  const offer = await list("provider-browser");
  assert.equal(offer.pinCode, "395009");
  assert.equal(offer.status, "available");
  assert.ok(!JSON.stringify(offer).includes("Private"));
  assert.equal((await request("customer-browser", true)).status, 403);
  assert.equal((await request("provider-browser", true)).status, 200);
  assert.equal((await request("another-provider", true)).status, 409);
  assert.equal(await list("another-provider"), undefined);
  assert.deepEqual(job.statusHistory.map(event => event.status), ["assigned", "on_the_way"]);
  assert.deepEqual(messages, [{ userId: job.userId, method: "sendBookingConfirmation" }]);
});
