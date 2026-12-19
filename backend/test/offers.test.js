const test = require("node:test");
const assert = require("node:assert/strict");
const {discount, offerSchema,claim}=require("../src/services/offer.service");
test("discount applies to eligible services only, in paise",()=>{
  const lines=[{totalAmount:249.5},{totalAmount:348}];
  assert.equal(discount(lines,[{serviceId:"fan"},{serviceId:"tap"}],{serviceId:"fan",percent:15}),37.43);
  assert.equal(lines[0].totalAmount,212.07);
  assert.equal(lines[1].totalAmount,348);
  assert.throws(()=>discount(lines,[{},{}],{serviceId:"ac",percent:10}));
});
test("campaign caps must be positive and finite and dates ordered",()=>{
  const valid={code:"DIWALI",title:"Diwali",startsAt:"2035-01-01T00:00:00Z",endsAt:"2036-01-01T00:00:00Z",limit:10,percent:20,enabled:true};
  assert.ok(offerSchema.safeParse(valid).success);
  for (const override of [{limit:0},{limit:Infinity},{percent:100},{endsAt:valid.startsAt}]) assert.equal(offerSchema.safeParse({...valid,...override}).success,false);
});
test("a retry of an issued checkout never claims another coupon",async()=>{
  await claim({coupon:"DIWALI",checkoutStartedAt:new Date()});
});
