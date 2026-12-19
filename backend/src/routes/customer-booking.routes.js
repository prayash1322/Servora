const express = require("express");
const mongoose = require("mongoose");
const { requireClerkAuth: auth } = require("../middleware/require-clerk-auth");
const requireRole = require("../middleware/require-role");
const { createBooking, listBookings, getBooking, cancelBooking, lastAddress } = require("../controllers/customer-booking.controller");
const Booking = require("../models/Booking");
const HttpError = require("../utils/http-error");
const { createBookingLifecycle } = require("../services/booking-lifecycle.service");
function createCustomerBookingRouter({ authenticate = auth, lifecycleOptions } = {}) {
  const router = express.Router();
  const lifecycle = createBookingLifecycle({ bookingModel: Booking, ...lifecycleOptions });
  router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
  router.use(authenticate, requireRole("customer"));
  router.post("/", createBooking);
  router.get("/", listBookings);
  router.get("/last-address", lastAddress);
  router.get("/:id", getBooking);
  router.get("/:id/codes", async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
    const booking = await Booking.findOne({ _id: id, userId: req.user._id })
      .select("status startOtpNonce startOtpExpiresAt completionOtpNonce completionOtpExpiresAt").lean();
    if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
    res.json({ code: lifecycle.customerCode(booking) });
  });
  router.post("/:id/rating", async (req,res)=>{
    const rating = req.body?.rating;
    if (!mongoose.isObjectIdOrHexString(req.params.id) || !Number.isInteger(rating) || rating < 1 || rating > 5)
      throw new HttpError(400,"INVALID_RATING","Choose one to five stars.");
    const result = await Booking.updateOne({ _id:req.params.id, userId:req.user._id, status:"completed", rating:null },{$set:{rating}});
    if(!result.modifiedCount) throw new HttpError(409,"RATING_UNAVAILABLE","Only completed, unrated jobs can be rated.");
    res.status(201).json({rating});
  });
  router.patch("/:id/cancel", cancelBooking);
  return router;
}
module.exports = createCustomerBookingRouter();
module.exports.createCustomerBookingRouter = createCustomerBookingRouter;
