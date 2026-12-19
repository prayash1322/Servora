const multer = require("multer");
const HttpError = require("../utils/http-error");

const allowed = new Set(["image/jpeg", "image/png", "application/pdf"]);
const maxDocumentBytes = 5 * 1024 * 1024;
const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function detectFileType(bytes) {
  if (bytes.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(pngHeader)) return "image/png";
  return null;
}

function validateFileSignature(file) {
  if (!file?.buffer || !allowed.has(file.mimetype) || detectFileType(file.buffer) !== file.mimetype) {
    throw new HttpError(400, "INVALID_FILE_CONTENT", "The uploaded file content does not match its type");
  }
  return true;
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxDocumentBytes, files: 1, fields: 1, fieldSize: 64, parts: 3 }, fileFilter: (_req, file, cb) => allowed.has(file.mimetype) ? cb(null, true) : cb(new HttpError(400, "INVALID_FILE_TYPE", "Only PDF, JPEG, and PNG files are accepted")) });

module.exports = upload;
module.exports.validateFileSignature = validateFileSignature;
module.exports.detectFileType = detectFileType;
module.exports.maxDocumentBytes = maxDocumentBytes;
