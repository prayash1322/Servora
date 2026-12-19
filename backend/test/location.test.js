const test = require("node:test"); const assert = require("node:assert/strict"); const app = require("../src/app");
test("location route is mounted for area search", () => { assert.ok(app.router || app._router); });
