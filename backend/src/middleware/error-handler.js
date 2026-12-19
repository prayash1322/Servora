const { ZodError } = require("zod");
const { MulterError } = require("multer");
const HttpError = require("../utils/http-error");

function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) return res.status(400).json({ error: { code: "INVALID_INPUT", message: "Check the submitted fields" } });
  if (error instanceof MulterError) {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({ error: { code: error.code, message: tooLarge ? "The document is too large" : "Check the submitted document" } });
  }
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
  const trusted = error instanceof HttpError;
  const body = { error: {
    code: trusted ? error.code : status >= 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST",
    message: status >= 500 ? "Something went wrong" : trusted ? error.message : "Check the request and try again",
  } };
  if (trusted && error.details && status < 500) body.error.details = error.details;
  return res.status(status).json(body);
}

module.exports = errorHandler;
