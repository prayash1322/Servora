const { z } = require("zod");
const Provider = require("../models/Provider");
const KycDocument = require("../models/KycDocument");
const providerRatings = require("../services/provider-ratings");
const Booking = require("../models/Booking");
const { dashboardWeek, dailyTotals, localDate } = require("../utils/dashboard-week");
const { providerJob, jobFields, activeJobStatuses } = require("../utils/provider-job");
const { loadEnv } = require("../config/env");
const { createImageKitService } = require("../services/imagekit.service");
const HttpError = require("../utils/http-error");
const { validateFileSignature } = require("../middleware/upload");
const { canProviderSetAvailability } = require("../services/booking-policies.service");

const profileSchema = z.object({ tradeCategory: z.string().trim().min(2).max(80), skills: z.array(z.string().trim().min(1).max(120)).max(20).default([]), experienceYears: z.coerce.number().int().min(0).max(80), servicePinCodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).min(1).max(20) });
const documentSchema = z.object({ documentType: z.enum(["aadhaar", "pan", "trade_certificate", "police_verification"]) });
const providerFields = "tradeCategory skills experienceYears servicePinCodes verificationStatus rejectionReason suspensionReason isVerified isAvailable";

async function jobsFor(provider) {
  const week = dashboardWeek();
  if (!canProviderSetAvailability(provider)) return { active: 0, completed: 0, recent: [], daily: dailyTotals(week, []) };
  const owner = { providerId: provider._id };
  const [active, completed, recent, activity, ratings] = await Promise.all([
    Booking.countDocuments({ ...owner, status: { $in: activeJobStatuses } }),
    Booking.countDocuments({ ...owner, status: "completed" }),
    Booking.find(owner).select(jobFields)
      .sort({ createdAt: -1, _id: -1 }).limit(8).lean(),
    Booking.aggregate([
      { $match: { ...owner, statusHistory: { $elemMatch: { status: "assigned", at: { $gte: week.from } } } } },
      { $unwind: "$statusHistory" },
      { $match: { "statusHistory.status": "assigned", "statusHistory.at": { $gte: week.from } } },
      { $group: { _id: localDate("$statusHistory.at"), value: { $sum: 1 } } },
    ]),
    providerRatings([provider._id]),
  ]);
  return {
    ratings: ratings.get(String(provider._id)) || null,
    active, completed, daily: dailyTotals(week, activity),
    recent: recent.map(providerJob),
  };
}

async function profile(req, res) {
  const { servicePinCodes, ...identity } = profileSchema.parse(req.body);
  // Updating coverage must never change a trade that an admin already reviewed.
  const provider = await Provider.findOneAndUpdate({ userId: req.user._id }, {
    $set: { servicePinCodes: [...new Set(servicePinCodes)] },
    $setOnInsert: { ...identity, verificationStatus: "pending" },
  }, { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }).select(providerFields).lean();
  res.json({ provider });
}

async function uploadKyc(req, res, next) { try { const { documentType } = documentSchema.parse(req.body); if (!req.file) throw new HttpError(400, "FILE_REQUIRED", "A KYC document is required"); validateFileSignature(req.file); const user = req.user; const provider = await Provider.findOne({ userId: user?._id }); if (!provider) throw new HttpError(404, "PROVIDER_PROFILE_REQUIRED", "Create a provider profile first"); const imagekit = createImageKitService(loadEnv(process.env)); const uploaded = await imagekit.uploadPrivate(req.file, `${provider._id}-${documentType}`); const document = await KycDocument.create({ providerId: provider._id, documentType, imagekitFileId: uploaded.fileId, privatePath: uploaded.filePath }); return res.status(201).json({ document: { id: document._id, documentType, verificationStatus: document.verificationStatus } }); } catch (error) { return next(error); } }

async function me(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select(providerFields).lean();
    if (!provider) throw new HttpError(404, "PROVIDER_PROFILE_NOT_FOUND", "Provider profile not found");
    const [documents, jobs] = await Promise.all([KycDocument.aggregate([
      { $match: { providerId: provider._id } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $group: { _id: "$documentType", status: { $first: "$verificationStatus" }, reason: { $first: "$reviewReason" } } },
      { $project: { _id: 0, documentType: "$_id", verificationStatus: "$status", reviewReason: "$reason" } },
    ]), jobsFor(provider)]);
    return res.set("Cache-Control", "private, no-store").json({ provider, documents, jobs });
  } catch (error) { return next(error); }
}
async function availability(req, res, next) { try { const input = z.object({ isAvailable: z.boolean() }).parse(req.body); const provider = await Provider.findOne({ userId: req.user._id }); if (!provider) throw new HttpError(404, "PROVIDER_PROFILE_NOT_FOUND", "Provider profile not found"); if (!canProviderSetAvailability(provider)) throw new HttpError(403, "PROVIDER_NOT_VERIFIED", "Provider must be approved before changing availability"); provider.isAvailable = input.isAvailable; await provider.save(); return res.json({ provider: { id: provider._id, isAvailable: provider.isAvailable } }); } catch (error) { return next(error); } }

async function serviceAreas(req, res) {
  const { servicePinCodes } = profileSchema.pick({ servicePinCodes: true }).strict().parse(req.body);
  const provider = await Provider.findOneAndUpdate({ userId: req.user._id },
    { $set: { servicePinCodes: [...new Set(servicePinCodes)] } }, { returnDocument: "after", runValidators: true });
  if (!provider) throw new HttpError(404, "PROVIDER_PROFILE_NOT_FOUND", "Create a profile first.");
  res.json({ servicePinCodes: provider.servicePinCodes });
}

module.exports = { profile, serviceAreas, uploadKyc, me, availability };
