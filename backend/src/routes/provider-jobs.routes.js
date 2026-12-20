const requireApprovedProvider = require("../middleware/require-approved-provider");
const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const { requireClerkAuth: auth } = require("../middleware/require-clerk-auth");
const requireRole = require("../middleware/require-role");
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");
const { createBookingLifecycle } = require("../services/booking-lifecycle.service");
const { sendBookingEmail } = require("../services/resend.service");
const { providerJob, jobFields, activeJobStatuses } = require("../utils/provider-job");
const HttpError = require("../utils/http-error");

const { offerFilter } = require("../services/job-offers");
const pageSize = 12;
const listSchema = z.object({
  view: z.enum(["active", "history"]).default("active"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });
function createProviderJobsRouter({ authenticate = auth, notify = sendBookingEmail, lifecycleOptions } = {}) {
  const router = express.Router();
  const lifecycle = createBookingLifecycle({ bookingModel: Booking, providerModel: Provider, ...lifecycleOptions });
  const limitOtp = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 12,
    keyGenerator: (req) => String(req.providerId),
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  router.use(authenticate, requireRole("provider"), requireApprovedProvider);

  router.get("/", async (req, res) => {
    const input = listSchema.safeParse(req.query);
    if (!input.success) throw new HttpError(400, "JOB_LIST_INVALID", "Choose a valid job view and page");
    const { view, page } = input.data;
    const owned = { providerId: req.providerId, status: { $in: view === "active" ? activeJobStatuses : ["completed", "cancelled"] } };
    const offers = view === "active" ? await offerFilter(req.provider) : null;
    const match = offers ? { $or: [owned, offers] } : owned;
    const [jobs, total] = await Promise.all([
      Booking.find(match).select(`${jobFields} completionOtpExpiresAt address.pinCode`).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Booking.countDocuments(match),
    ]);
    res.json({ jobs: jobs.map(providerJob), page, pageSize, total });
  });

  router.param("id", (_req, _res, next, value) => {
    if (!mongoose.isObjectIdOrHexString(value)) return next(new HttpError(404, "JOB_NOT_FOUND", "Job not found"));
    next();
  });

  router.patch("/:id/claim", async (req, res) => {
    const booking = await lifecycle.claim({
      bookingId: req.params.id, providerId: req.providerId, filter: await offerFilter(req.provider),
    });
    const emailStatus = await notify(booking, "sendBookingConfirmation");
    res.json({ booking: providerJob(booking), emailStatus });
  });

  router.patch("/:id/accept", async (req, res) => {
    const booking = await lifecycle.accept({ bookingId: req.params.id, providerId: req.providerId });
    res.json({ booking: providerJob(booking) });
  });

  function withOtp(action) {
    return async (req, res) => {
      const input = codeSchema.safeParse(req.body);
      if (!input.success) throw new HttpError(400, "OTP_FORMAT_INVALID", "Enter a six-digit code");
      const booking = await lifecycle[action]({ bookingId: req.params.id, providerId: req.providerId, code: input.data.code });
      res.json({ booking: providerJob(booking) });
    };
  }

  router.post("/:id/start", limitOtp, withOtp("start"));
  router.post("/:id/request-completion", limitOtp, async (req, res) => {
    const { booking, code } = await lifecycle.requestCompletion({ bookingId: req.params.id, providerId: req.providerId });
    const emailStatus = await notify(booking, "sendCompletionCode", { code });
    res.json({ booking: providerJob(booking), emailStatus });
  });
  router.post("/:id/complete", limitOtp, withOtp("complete"));
  return router;
}

module.exports = createProviderJobsRouter();
module.exports.createProviderJobsRouter = createProviderJobsRouter;
