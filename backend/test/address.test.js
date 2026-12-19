const test = require("node:test");
const assert = require("node:assert/strict");
const { createBooking } = require("../src/controllers/customer-booking.controller");
const { createCustomerBookingRouter } = require("../src/routes/customer-booking.routes");
const Booking = require("../src/models/Booking");
const User = require("../src/models/User");
const { addressError, cityError, pinError, normalizeAddress } = require("../../packages/validation/address.mjs");

test("saved address stays private, filters by PIN and skips invalid historical addresses", async t => {
  const home = {line1:"B-12 Green Park",city:"Surat",pinCode:"395007"};
  const work = {line1:"18 Station Road",city:"Surat",pinCode:"395009"};
  const rows = [
    {userId:"other", address:{...home,line1:"22 Private Road"}},
    {userId:"owner", address:{...home,line1:"hlbhbhvlhv"}},
    {userId:"owner", address:work},
    {userId:"owner", address:home},
  ];
  t.mock.method(User,"findOne",({clerkUserId})=>({lean:async()=>({
    _id:clerkUserId, role:clerkUserId==="provider"?"provider":"customer", status:"active",
  })}));
  t.mock.method(Booking,"find",filter=>({
    select(fields){assert.equal(fields,"address -_id");return this;},
    sort(order){assert.deepEqual(order,{createdAt:-1,_id:-1});return this;},
    lean(){return this;},
    cursor(){
      const pin = filter["address.pinCode"];
      return {
        async *[Symbol.asyncIterator](){
          for (const row of rows) if(row.userId===filter.userId && (!pin || pin===row.address.pinCode))
            yield {address:{...row.address,label:"Home"}};
        },
        async close(){},
      };
    },
  }));
  const app = require("express")();
  app.use(createCustomerBookingRouter({authenticate(req,res,next){
    req.clerkUserId = req.get("test-user");
    if (!req.clerkUserId) return res.sendStatus(401);
    next();
  }}));
  app.use(require("../src/middleware/error-handler"));
  const server = app.listen(0,"127.0.0.1");
  t.after(()=>server.close());
  await require("node:events").once(server,"listening");
  const get = (user,query="")=>fetch("http://127.0.0.1:"+server.address().port+"/last-address"+query,
    {headers:user?{"test-user":user}:{}});
  assert.equal((await get()).status,401);
  assert.equal((await get("provider")).status,403);
  const latest = await get("owner","?userId=other");
  assert.match(latest.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await latest.json(),{address:work});
  assert.deepEqual(await (await get("owner","?pinCode=395007")).json(),{address:home});
  assert.deepEqual(await (await get("new")).json(),{address:null});
  assert.deepEqual(await (await get("owner","?pinCode=395005")).json(),{address:null});
  assert.equal((await get("owner","?pinCode=wrong")).status,400);
});

test("accept numbered and named homes, including local scripts", () => {
  for (const line of ["103 Jaydarshan Apartment", "B-12, Green Park, Vesu", "Shanti Villa, Canal Road",
    "૧૦૨, શાંતિ એપાર્ટમેન્ટ, વેસુ", "१२, शांति नगर"]) {
    assert.equal(addressError(line), "", line);
  }
  assert.equal(normalizeAddress("  12,\n  Canal   Road "), "12, Canal Road");
  for (const city of ["Surat", "સુરત", "Navi Mumbai"]) assert.equal(cityError(city), "");
  assert.equal(pinError("395005"), "");
});

test("reject incomplete addresses on single bookings and carts before reserving slots", async () => {
  const item = { serviceId:"tap", slotDate:"2030-01-12", slotTime:"10:00 am to 11:00 am" };
  for (const bad of [{line1:"hlbhbhvlhv"}, {line1:"    "}, {line1:"1234567890"}, {line1:"aaaa bbbb cccc"},
    {line1:"Flat 12"}, {line1:"<script> Flat 12 Main Road"}, {city:"1234"}, {pinCode:"012345"}, {pinCode:"000000"}]) {
    const address = { label:"Home", line1:"B-12 Green Park", city:"Surat", pinCode:"395005", ...bad };
    for (const body of [{...item,address}, {items:[item],address,checkoutRequestId:crypto.randomUUID()}]) {
      await assert.rejects(createBooking({body}, {}), {code:"BOOKING_INVALID",status:400});
    }
  }
});
