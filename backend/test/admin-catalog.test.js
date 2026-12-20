const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const app = require("../src/app");
const Service = require("../src/models/Service");
const Category = require("../src/models/Category");
const Session = require("../src/models/AdminSession");
const { hashToken } = require("../src/services/admin-auth.service");

test("admin can publish, pause and restore a service without losing its row", async t => {
  Object.assign(process.env, {
    MONGO_URI: "mongodb://db.invalid/servora",
    SUPER_ADMIN_EMAIL: "admin@servora.test",
    SUPER_ADMIN_PASSWORD_HASH: "unused-password-hash-in-this-test",
    SUPER_ADMIN_TOTP_SECRET: "unused-totp-secret-in-this-test",
  });
  t.mock.method(Session, "findOne", async q => q.tokenHash === hashToken("test-session")
    ? { email: process.env.SUPER_ADMIN_EMAIL, expiresAt: new Date(Date.now()+60000) } : null);
  const rows = [];
  t.mock.method(Category, "exists", async q => q.slug === "plumbing");
  t.mock.method(Category, "create", async item => item);
  t.mock.method(Service, "exists", q => rows.some(s => q.$or[1].slug.$in.includes(s.slug)));
  t.mock.method(Service, "create", async item => { rows.push(item); return item; });
  t.mock.method(Service, "find", filter => ({
    sort() { return this; },
    lean: () => rows.filter(s => filter?.isActive === undefined || s.isActive === filter.isActive),
  }));
  t.mock.method(Service, "findOne", q => ({
    lean: () => rows.find(s => s.isActive === q.isActive && q.$or.some(k => k.id === s.id || k.slug === s.slug)),
  }));
  t.mock.method(Service, "findOneAndUpdate", ({id}, update) => ({
    lean: () => {
      const row = rows.find(s => s.id === id);
      return row ? Object.assign(row, update.$set) : null;
    },
  }));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const api = (path, method="GET", body, admin=true) => fetch(
    "http://127.0.0.1:"+server.address().port+"/api/"+path, {
      method, body: JSON.stringify(body), headers: {
        "Content-Type":"application/json", cookie: admin ? "servora_admin_session=test-session" : "",
      },
    });
  const list = "admin/catalog/services";
  const status = list+"/tap/status";
  assert.equal((await api(list,"GET",undefined,false)).status,401);
  assert.equal((await api(status,"PATCH",{isActive:false},false)).status,401);
  assert.equal((await api("admin/catalog/categories","POST",{slug:"plumbing",name:"Plumbing"})).status,201);
  for (const id of ["tap","drain"]) {
    const item = {id,slug:id,title:id,description:"Plumbing repairs",categorySlug:"plumbing",
      basePrice:200,inspectionFee:0,estimatedMins:45,warrantyDays:7};
    assert.equal((await api(list,"POST",item)).status,201);
    assert.equal((await api(list,"POST",item)).status,409);
  }
  assert.equal((await api(status,"PATCH",{isActive:"false"})).status,400);
  assert.equal((await api(list+"/missing/status","PATCH",{isActive:true})).status,404);
  const pricing = list+"/tap/pricing";
  const price = {basePrice:310,inspectionFee:40};
  assert.equal((await api(pricing,"PATCH",price,false)).status,401);
  assert.equal((await api(list+"/missing/pricing","PATCH",price)).status,404);
  for (const invalid of [{}, {basePrice:1}, {...price,basePrice:-1}, {...price,inspectionFee:0.5},
    {...price,isActive:false}, {...price,basePrice:"310"}, {basePrice:0,inspectionFee:0}]) {
    assert.equal((await api(pricing,"PATCH",invalid)).status,400);
  }
  for (const isActive of [false,true]) {
    assert.equal((await api(status,"PATCH",{isActive})).status,200);
    const next = {...price, basePrice:isActive ? 330 : 310};
    assert.equal((await api(pricing,"PATCH",next)).status,200);
    const all = await (await api(list)).json();
    assert.equal(all.services[0].basePrice,next.basePrice);
    assert.equal(all.services[0].inspectionFee,40);
    assert.equal(all.services[1].basePrice,200);
    assert.deepEqual(all.services.map(s => s.isActive),[isActive,true]);
    const visible = await (await api("services","GET",undefined,false)).json();
    if (isActive) assert.equal(visible.services[0].basePrice,330);
    assert.deepEqual(visible.services.map(s=>s.id),isActive ? ["tap","drain"] : ["drain"]);
    assert.equal((await api("services/tap","GET",undefined,false)).status,isActive ? 200 : 404);
  }

  const sharp = require("sharp");
  const request = global.fetch;
  process.env.IMAGEKIT_PRIVATE_KEY = "private_fixture";
  process.env.IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/fixture";
  const imageUrl = "https://ik.imagekit.io/fixture/servora/services/sink.webp";
  const uploads = t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(new URL(url).hostname, "upload.imagekit.io");
    assert.equal(options.body.get("folder"), "/servora/services");
    const file = options.body.get("file");
    const meta = await sharp(Buffer.from(await file.arrayBuffer())).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ["webp", 480, 960]);
    return Response.json({ fileId:"fixture", url:imageUrl });
  });
  const send = bytes => {
    const body = new FormData();
    body.append("service", JSON.stringify({...rows[0],id:"sink",slug:"sink",isActive:true}));
    body.append("image", new Blob([bytes], {type:"image/png"}), "photo.png");
    return request("http://127.0.0.1:"+server.address().port+"/api/"+list, {
      method:"POST", body, headers:{cookie:"servora_admin_session=test-session"},
    });
  };
  assert.equal((await send("invalid")).status,400);
  assert.equal(uploads.mock.callCount(),0);
  const response = await send(await sharp({create:{width:600,height:1200,channels:3,background:"red"}}).png().toBuffer());
  assert.equal(response.status,201);
  assert.equal((await response.json()).service.imageUrl,imageUrl);
});
