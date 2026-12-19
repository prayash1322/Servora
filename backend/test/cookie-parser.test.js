const test = require("node:test");
const assert = require("node:assert/strict");
test("cookie-parser is installed and app middleware is available", () => {
  assert.equal(typeof require("cookie-parser"), "function");
  const app = require("../src/app");
  assert.ok(app._router || app.router);
});
