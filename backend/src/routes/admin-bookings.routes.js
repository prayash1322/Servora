const express = require("express");
const mongoose = require("mongoose");
const { requireAdminSession } = require("../middleware/require-admin-session");
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");
const { sendBookingEmail } = require("../services/resend.service");
const { createBookingLifecycle } = require("../services/booking-lifecycle.service");
const { providerJob } = require("../utils/provider-job");
const HttpError = require("../utils/http-error");

function createAdminBookingsRouter({ authenticate = requireAdminSession, notify = sendBookingEmail, lifecycleOptions } = {}) {
  const router = express.Router();
  const lifecycle = createBookingLifecycle({ bookingModel: Booking, providerModel: Provider, ...lifecycleOptions });

  router.patch("/:id/assign", authenticate, async (req, res) => {
    const { id } = req.params;
    const providerId = req.body?.providerId;
    if (![id, providerId].every((value) => typeof value === "string" && mongoose.isObjectIdOrHexString(value))) {
      throw new HttpError(400, "ASSIGNMENT_INVALID", "Choose a valid booking and provider");
    }
    const previousProviderId = req.body?.previousProviderId;
    if (previousProviderId !== undefined && (typeof previousProviderId !== "string" || !mongoose.isObjectIdOrHexString(previousProviderId))) {
      throw new HttpError(400, "ASSIGNMENT_INVALID", "Invalid previous assignment.");
    }
    const booking = await lifecycle.assign({ bookingId: id, providerId, previousProviderId, actorId: req.admin.email });
    const emailStatus = await notify(booking, "sendBookingConfirmation");
    return res.set("Cache-Control", "private, no-store").json({ booking: providerJob(booking), emailStatus });
  });
  return router;
}

module.exports = createAdminBookingsRouter();
module.exports.createAdminBookingsRouter = createAdminBookingsRouter;
