const { z } = require("zod");
const Provider = require("../models/Provider");
const KycDocument = require("../models/KycDocument");
const { loadEnv } = require("../config/env");
const { createImageKitService } = require("../services/imagekit.service");
const HttpError = require("../utils/http-error");

const providerRatings = require("../services/provider-ratings");
const providerStatuses = new Set(["pending", "approved", "rejected", "suspended"]);
const documentFields = "documentType verificationStatus reviewReason reviewedBy reviewedAt createdAt";
const decisionSchema = z.enum(["approve", "reject"]);
const reasonSchema = z.string().trim().min(1).max(500);
const extension = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };

function requireId(value, code) {
  if (!/^[0-9a-f]{24}$/i.test(value ?? "")) throw new HttpError(404, code, "Record not found");
  return value;
}

function readDecision(value, reason) {
  const decision = decisionSchema.safeParse(value);
  if (!decision.success) throw new HttpError(400, "INVALID_DECISION", "Choose approve or reject");
  const note = reasonSchema.safeParse(reason);
  if (!note.success) throw new HttpError(400, "REVIEW_REASON_REQUIRED", "Enter a reason of 1 to 500 characters");
  return { verificationStatus: decision.data === "approve" ? "approved" : "rejected", reviewReason: note.data };
}

function documentSummary(document, isCurrent) {
  const { _id, documentType, verificationStatus, reviewReason, reviewedBy, reviewedAt, createdAt } = document;
  return { id: _id, documentType, verificationStatus, reviewReason, reviewedBy, reviewedAt, createdAt, isCurrent };
}

async function documentsFor(providerId) {
  const documents = await KycDocument.find({ providerId }).sort({ createdAt: -1, _id: -1 }).select(documentFields).lean();
  const seen = new Set();
  return documents.map((document) => {
    const isCurrent = !seen.has(document.documentType);
    seen.add(document.documentType);
    return documentSummary(document, isCurrent);
  });
}

async function list(req, res, next) {
  try {
    const status = req.query.status || "pending";
    if (!providerStatuses.has(status)) throw new HttpError(400, "INVALID_STATUS", "Invalid provider status");
    res.set("Cache-Control", "private, no-store");
    const providers = await Provider.find({ verificationStatus: status }).sort({ createdAt: 1 }).lean();
    const ratings = await providerRatings(providers.map(p => p._id));
    for (const provider of providers) provider.ratingSummary = ratings.get(String(provider._id)) || null;
    return res.json({ providers });
  } catch (error) { return next(error); }
}

async function listDocuments(req, res, next) {
  try {
    const providerId = requireId(req.params.id, "PROVIDER_NOT_FOUND");
    if (!await Provider.exists({ _id: providerId })) throw new HttpError(404, "PROVIDER_NOT_FOUND", "Provider not found");
    res.set("Cache-Control", "private, no-store");
    return res.json({ documents: await documentsFor(providerId) });
  } catch (error) { return next(error); }
}

async function viewDocument(req, res, next) {
  try {
    const providerId = requireId(req.params.id, "PROVIDER_NOT_FOUND");
    const _id = requireId(req.params.documentId, "KYC_DOCUMENT_NOT_FOUND");
    const document = await KycDocument.findOne({ _id, providerId }).select("privatePath").lean();
    if (!document) throw new HttpError(404, "KYC_DOCUMENT_NOT_FOUND", "Document not found");

    const { bytes, mime } = await createImageKitService(loadEnv(process.env)).readPrivate(document.privatePath);
    res.set({
      "Cache-Control": "private, no-store",
      "Content-Type": mime,
      "Content-Disposition": `inline; filename="kyc-document.${extension[mime]}"`,
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    });
    return res.send(bytes);
  } catch (error) { return next(error); }
}

async function reviewDocument(req, res, next) {
  try {
    const providerId = requireId(req.params.id, "PROVIDER_NOT_FOUND");
    const _id = requireId(req.params.documentId, "KYC_DOCUMENT_NOT_FOUND");
    const decision = readDecision(req.body?.decision, req.body?.reason);
    const filter = { _id, providerId };
    const document = await KycDocument.findOneAndUpdate(
      { ...filter, verificationStatus: "pending" },
      { $set: { ...decision, reviewedBy: req.admin.email, reviewedAt: new Date() } },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!document) {
      if (!await KycDocument.exists(filter)) throw new HttpError(404, "KYC_DOCUMENT_NOT_FOUND", "Document not found");
      throw new HttpError(409, "KYC_ALREADY_REVIEWED", "This document has already been reviewed");
    }
    return res.json({ document: documentSummary(document) });
  } catch (error) { return next(error); }
}

async function changeAccess(req, res, _id) {
  const action = req.params.decision;
  const suspend = action === "suspend";
  const reason = reasonSchema.safeParse(req.body?.reason);
  if (!reason.success) throw new HttpError(400, "REVIEW_REASON_REQUIRED", "Enter a reason of 1 to 500 characters");
  const filter = suspend
    ? { _id, verificationStatus: "approved", isVerified: true }
    : { _id, verificationStatus: "suspended", suspensionReason: { $exists: true } };
  const updated = await Provider.findOneAndUpdate(filter, {
    $set: { verificationStatus: suspend ? "suspended" : "approved", isVerified: !suspend,
      isAvailable: false, ...(suspend ? { suspensionReason: reason.data } : {}) },
    ...(!suspend && { $unset: { suspensionReason: 1 } }),
    $push: { accessHistory: { action, reason: reason.data, admin: req.admin.email, at: new Date() } },
  }, { returnDocument: "after", runValidators: true }).lean();
  if (!updated) throw new HttpError(409, "ACCESS_CHANGED", "Provider status changed. Refresh and try again.");
  return res.json({ status: updated.verificationStatus });
}

async function decide(req, res, next) {
  try {
    const _id = requireId(req.params.id, "PROVIDER_NOT_FOUND");
    if (["suspend", "restore"].includes(req.params.decision)) return await changeAccess(req, res, _id);
    const decision = readDecision(req.params.decision, req.body?.reason);
    const provider = await Provider.findById(_id).lean();
    if (!provider) throw new HttpError(404, "PROVIDER_NOT_FOUND", "Provider not found");
    if (provider.verificationStatus !== "pending") {
      throw new HttpError(409, "PROVIDER_ALREADY_REVIEWED", "This application is no longer pending");
    }

    const approved = decision.verificationStatus === "approved";
    const documents = approved ? (await documentsFor(_id)).filter((document) => document.isCurrent) : [];
    if (approved && (!documents.length || documents.some((document) => document.verificationStatus !== "approved"))) {
      throw new HttpError(409, "KYC_REVIEW_INCOMPLETE", "Approve the latest documents before approving the provider");
    }

    const update = {
      $set: {
        ...decision,
        isVerified: approved,
        isAvailable: false,
        reviewedDocumentIds: documents.map((document) => document.id),
        reviewedBy: req.admin.email,
        reviewedAt: new Date(),
      },
    };
    if (approved) update.$unset = { rejectionReason: 1 };
    else update.$set.rejectionReason = decision.reviewReason;

    const updated = await Provider.findOneAndUpdate({ _id, verificationStatus: "pending" }, update, { returnDocument: "after", runValidators: true }).lean();
    if (!updated) throw new HttpError(409, "PROVIDER_ALREADY_REVIEWED", "This application is no longer pending");
    return res.json({ provider: updated });
  } catch (error) { return next(error); }
}

module.exports = { list, decide, listDocuments, viewDocument, reviewDocument };
