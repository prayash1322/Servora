const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const providerJobsFixture = require("../test-fixtures/provider-jobs-server");

test("provider jobs API runs through assignment, acceptance, start and completion with private OTPs", async (t) => {
  const { app, job, providerId, messages, advanceTime } = await providerJobsFixture(t.mock.method.bind(t.mock));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const root = `http://127.0.0.1:${server.address().port}/api/provider/jobs`;
  const bookingRoot = new URL(`/api/bookings/${job._id}`, root);
  const codesUrl = `${bookingRoot}/codes`;
  const customer = { Authorization: "Bearer customer-browser-fixture" };
  const authorized = { Authorization: "Bearer provider-browser-fixture" };
  const send = (step, code, headers = authorized) => fetch(`${root}/${job._id}/${step}`, {
    headers: { ...headers, "Content-Type": "application/json" },
    method: step === "accept" ? "PATCH" : "POST",
    body: code === undefined ? undefined : JSON.stringify({ code }),
  });

  assert.equal((await fetch(root)).status, 401);
  assert.equal((await fetch(root, { headers: { Authorization: "Bearer pending-provider-fixture" } })).status, 403);
  const assigned = await fetch(new URL(`/api/admin/bookings/${job._id}/assign`, root), {
    method: "PATCH",
    headers: { Authorization: "Bearer admin-browser-fixture", "Content-Type": "application/json" },
    body: JSON.stringify({ providerId }),
  });
  assert.equal(assigned.status, 200);
  assert.equal((await assigned.json()).booking.status, "assigned");
  assert.deepEqual(messages, [{ userId: "customer-1", method: "sendBookingConfirmation" }]);
  assert.equal((await fetch(codesUrl)).status, 401);
  assert.equal((await fetch(codesUrl, { headers: authorized })).status, 403);
  assert.equal((await fetch(codesUrl, { headers: { Authorization: "Bearer another-customer-fixture" } })).status, 404);
  const startCodeResponse = await fetch(codesUrl, { headers: customer });
  assert.equal(startCodeResponse.headers.get("cache-control"), "private, no-store");
  const { code: start } = await startCodeResponse.json();
  assert.equal(start.stage, "start");
  assert.match(start.code, /^\d{6}$/);
  const { booking: customerBooking } = await (await fetch(bookingRoot, { headers: customer })).json();
  assert.equal(customerBooking.startOtpNonce, undefined);
  const list = await fetch(root, { headers: authorized });
  assert.equal(list.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await list.json()).jobs.map((record) => record.bookingNumber), [job.bookingNumber]);
  assert.equal((await fetch(`${root}?page=0`, { headers: authorized })).status, 400);
  assert.equal((await send("accept", undefined, { Authorization: "Bearer another-provider-fixture" })).status, 409);
  assert.equal((await send("request-completion")).status, 409);
  assert.equal((await send("start", start.code)).status, 409);

  const accepted = await send("accept");
  assert.equal(accepted.status, 200);
  assert.equal((await accepted.json()).booking.status, "on_the_way");
  assert.equal((await send("accept")).status, 409);
  const wrong = start.code === "000000" ? "000001" : "000000";
  assert.equal((await send("start", wrong)).status, 409);
  const started = await send("start", start.code);
  assert.equal(started.status, 200);
  assert.equal((await started.json()).booking.status, "in_progress");
  assert.equal((await send("start", start.code)).status, 409);
  assert.deepEqual(await (await fetch(codesUrl, { headers: customer })).json(), { code: null });
  const finish = await send("request-completion");
  assert.equal(finish.status, 200);
  const finishBody = await finish.json();
  assert.equal(finishBody.booking.status, "awaiting_completion_otp");
  assert.ok(finishBody.booking.completionCodeExpiresAt);
  assert.equal(finishBody.emailStatus, "submitted");
  const { code: completion } = await (await fetch(codesUrl, { headers: customer })).json();
  assert.equal(completion.stage, "completion");
  assert.notEqual(completion.code, start.code);
  assert.equal(finishBody.code, undefined);
  assert.equal(finishBody.booking.completionOtpNonce, undefined);
  assert.deepEqual(messages[1], { userId: "customer-1", method: "sendCompletionCode", code: completion.code });
  assert.equal((await send("request-completion")).status, 409);
  assert.equal((await send("complete", start.code)).status, 409);
  advanceTime(30 * 60 * 1000);
  assert.deepEqual(await (await fetch(codesUrl, { headers: customer })).json(), { code: null });
  assert.equal((await send("complete", completion.code)).status, 409);
  assert.equal((await send("request-completion")).status, 200);
  const { code: renewed } = await (await fetch(codesUrl, { headers: customer })).json();
  assert.notEqual(renewed.code, completion.code);
  assert.deepEqual(messages[2], { userId: "customer-1", method: "sendCompletionCode", code: renewed.code });
  const complete = await send("complete", renewed.code);
  assert.equal(complete.status, 200);
  const completed = (await complete.json()).booking;
  assert.equal(completed.status, "completed");
  assert.deepEqual(Object.keys(completed).sort(), ["bookingNumber", "id", "service", "slotDate", "slotTime", "status"]);
  assert.equal((await send("complete", renewed.code)).status, 409);
  assert.deepEqual(await (await fetch(codesUrl, { headers: customer })).json(), { code: null });
  assert.equal(job.startOtpHash, undefined);
  assert.equal(job.completionOtpHash, undefined);
  assert.equal(job.startOtpNonce, undefined);
  assert.equal(job.completionOtpNonce, undefined);
  assert.deepEqual(job.statusHistory.map(({ status }) => status), ["assigned", "on_the_way", "in_progress", "awaiting_completion_otp", "awaiting_completion_otp", "completed"]);
  const active = await fetch(root, { headers: authorized });
  assert.deepEqual((await active.json()).jobs, []);
  const history = await fetch(`${root}?view=history`, { headers: authorized });
  assert.deepEqual((await history.json()).jobs, [completed]);
});
