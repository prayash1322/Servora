const { ImageKit, toFile } = require("@imagekit/nodejs");
const HttpError = require("../utils/http-error");
const { detectFileType, maxDocumentBytes } = require("../middleware/upload");

const unavailable = () => new HttpError(502, "KYC_FILE_UNAVAILABLE", "Could not open the document");

async function readDocument(client, urlEndpoint, path) {
  if (!/^\/servora\/kyc\/[a-z0-9][a-z0-9_.-]*$/i.test(path)) throw unavailable();
  try {
    const url = new URL(client.helper.buildSrc({ src: path, urlEndpoint, signed: true, expiresIn: 60 }));
    if (url.protocol !== "https:") throw unavailable();
    const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(7000) });
    if (!response.ok || !response.body) throw unavailable();

    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxDocumentBytes) {
        await reader.cancel();
        throw unavailable();
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks, length);
    const mime = detectFileType(bytes);
    if (!mime) throw unavailable();
    return { bytes, mime };
  } catch {
    throw unavailable();
  }
}

function createImageKitService(env) {
  if (!env.IMAGEKIT_PRIVATE_KEY || !env.IMAGEKIT_URL_ENDPOINT) throw new HttpError(503, "IMAGEKIT_NOT_CONFIGURED", "Image upload is not configured");
  const client = new ImageKit({ privateKey: env.IMAGEKIT_PRIVATE_KEY, timeout: 10_000, maxRetries: 0 });
  return {
    async uploadService(buffer, slug) {
      const fileName = slug + ".webp";
      return client.files.upload({
        file: await toFile(buffer, fileName, { type: "image/webp" }),
        fileName, folder: "/servora/services", useUniqueFileName: true, isPrivateFile: false,
      });
    },
    removeService: (id) => client.files.delete(id),
    async uploadPrivate(file, name) {
      const extension = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" }[file.mimetype];
      const fileName = `${name}.${extension}`;
      const uploaded = await client.files.upload({
        file: await toFile(file.buffer, fileName, { type: file.mimetype }),
        fileName, folder: "/servora/kyc", useUniqueFileName: true, isPrivateFile: true,
      });
      if (!uploaded.fileId || !uploaded.filePath) throw unavailable();
      return uploaded;
    },
    readPrivate: (path) => readDocument(client, env.IMAGEKIT_URL_ENDPOINT, path),
  };
}

module.exports = { createImageKitService };
