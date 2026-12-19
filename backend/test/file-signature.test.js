const test = require("node:test"); const assert = require("node:assert/strict"); const { validateFileSignature } = require("../src/middleware/upload");
test("file signature validation rejects HTML renamed as JPEG", () => { assert.throws(() => validateFileSignature({ mimetype: "image/jpeg", buffer: Buffer.from("<html>not an image</html>") }), { code: "INVALID_FILE_CONTENT" }); });
test("file signature validation accepts a PDF magic header", () => { assert.doesNotThrow(() => validateFileSignature({ mimetype: "application/pdf", buffer: Buffer.from("%PDF-1.7\n") })); });
