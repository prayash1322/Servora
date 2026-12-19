const test = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../src/controllers/catalog.controller");

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

const Category = require("../src/models/Category");
const Service = require("../src/models/Service");
const seed = require("../src/data/catalog.seed");

test("catalog requests only active records and filters by category", async t => {
  for (const [model, data] of [[Category, seed.categories], [Service, seed.services]]) {
    t.mock.method(model, "find", filter => {
      assert.equal(filter.isActive, true);
      return { sort: () => ({ lean: () => data.filter(item => !filter.categorySlug || item.categorySlug === filter.categorySlug) }) };
    });
  }
  const res = response();
  await controller.listCategories({}, res, (error) => { throw error; });
  assert.deepEqual(res.body.categories.map((item) => item.slug), ["electrical", "plumbing", "ac-cooling"]);

  const services = response();
  await controller.listServices({ query: { category: "plumbing" } }, services, (error) => { throw error; });
  assert.equal(services.body.services[0].basePrice, 249);
});

test("catalog returns a safe 404 for an unknown service", async t => {
  t.mock.method(Service, "findOne", () => ({ lean: () => null }));
  const res = response();
  await controller.getService({ params: { id: "does-not-exist" } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error.code, "SERVICE_NOT_FOUND");
});
