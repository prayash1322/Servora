const test = require("node:test");
const assert = require("node:assert/strict");
const { prepareCart } = require("../src/services/cart.service");
const services = ["tap", "fan"].map((id,i) => ({ id, _id: String(i), basePrice: 200+i, inspectionFee: 99, isActive: true }));
const items = services.map(s => ({serviceId:s.id, slotDate:"2030-05-04", slotTime:"10:00 am to 11:00 am", totalAmount:1}));
const cart = input => prepareCart(input,services,{pinCode:"395007"},0);
test("reject stale prices before booking and preserve earlier snapshots", () => {
  const [original] = cart(items);
  const changed = [{...services[0],basePrice:245,inspectionFee:54}];
  const visit = {...items[0],expectedBasePrice:200,expectedInspectionFee:99};
  assert.throws(()=>prepareCart([visit],changed,{},0),{code:"PRICE_CHANGED"});
  const [fresh] = prepareCart([{...visit,expectedBasePrice:245,expectedInspectionFee:54}],changed,{},0);
  assert.equal(fresh.serviceSnapshot.basePrice,245);
  assert.equal(original.serviceSnapshot.basePrice,200);
  assert.equal(original.inspectionFee,99);
});
test("shared visit takes one slot, with separate jobs priced from catalog", () => {
  const lines=cart(items);
  assert.equal(lines.filter(l=>l.slotKey).length,1);
  assert.deepEqual(lines.map(l=>l.totalAmount),[299,300]);
});
test("separate appointments hold both slots", () => {
  const lines=cart([items[0], {...items[1],slotDate:"2030-05-05"}]);
  assert.notEqual(lines[0].slotKey,lines[1].slotKey);
});
test("reject duplicate, missing, invalid and expired appointments", () => {
  for (const change of [{serviceId:"tap"},{serviceId:"unknown"},{slotTime:"bad"},{slotDate:"1969-01-01"}])
    assert.throws(()=>cart([items[0],{...items[1],...change}]));
});
