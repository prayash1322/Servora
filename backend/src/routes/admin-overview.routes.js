const express = require("express");
const { requireAdminSession } = require("../middleware/require-admin-session");
const Provider = require("../models/Provider");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const User = require("../models/User");
const { dashboardWeek, dailyTotals, localDate } = require("../utils/dashboard-week");

const router = express.Router();
const pending = { verificationStatus: "pending" };
const awaitingAssignment = { status: "paid", paymentStatus: "paid", providerId: null };

router.get("/", requireAdminSession, async (_req, res) => {
  const week = dashboardWeek();
  const [pendingCount, applications, assignmentCount, bookings, openOrderCount, payments, accounts, bookingCounts, paymentTotals, paidDays, bookingDays, verifiedCount, registrations] = await Promise.all([
    Provider.countDocuments(pending),
    Provider.find(pending).select("tradeCategory createdAt").sort({ createdAt: 1, _id: 1 }).limit(5).lean(),
    Booking.countDocuments(awaitingAssignment),
    Booking.find().select("bookingNumber serviceSnapshot.title slotDate slotTime status createdAt providerId")
      .sort({ createdAt: -1, _id: -1 }).limit(8).lean(),
    Payment.countDocuments({ status: "created" }),
    Payment.find().select("bookingId amount status updatedAt").sort({ updatedAt: -1, _id: -1 }).limit(8)
      .populate("bookingId", "bookingNumber").lean(),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { status: "paid" } }, { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: { status: "paid", verifiedAt: { $gte: week.from } } },
      { $group: { _id: localDate("$verifiedAt"), value: { $sum: "$amount" } } },
    ]),
    Booking.aggregate([
      { $match: { createdAt: { $gte: week.from } } },
      { $group: { _id: localDate("$createdAt"), value: { $sum: 1 } } },
    ]),
    Provider.countDocuments({ verificationStatus: "approved", isVerified: true }),
    User.find().select("name email role createdAt").sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
  ]);

  res.set("Cache-Control", "private, no-store").json({
    users: {
      recent: registrations.map(({ _id, name, email, role, createdAt }) => ({
        id: _id, displayName: name || email, role, createdAt,
      })),
      total: accounts.reduce((total, row) => total + row.count, 0),
      customers: accounts.find((row) => row._id === "customer")?.count ?? 0,
      providers: accounts.find((row) => row._id === "provider")?.count ?? 0,
    },
    providers: {
      pendingCount,
      verifiedCount,
      oldest: applications.map(({ _id, tradeCategory, createdAt }) => ({ id: _id, trade: tradeCategory, submittedAt: createdAt })),
    },
    bookings: {
      assignmentCount,
      total: bookingCounts.reduce((total, row) => total + row.count, 0),
      completedCount: bookingCounts.find((row) => row._id === "completed")?.count ?? 0,
      daily: dailyTotals(week, bookingDays),
      recent: bookings.map(({ _id, bookingNumber, serviceSnapshot, providerId, slotDate, slotTime, status, createdAt }) => ({
        id: _id, bookingNumber, providerId, service: serviceSnapshot?.title ?? null, slotDate, slotTime, status, createdAt,
      })),
    },
    payments: {
      openOrderCount,
      paidCount: paymentTotals[0]?.count ?? 0,
      paidInr: paymentTotals[0]?.amount ?? 0,
      daily: dailyTotals(week, paidDays),
      recent: payments.map(({ _id, bookingId, amount, status, updatedAt }) => ({
        id: _id, bookingNumber: bookingId?.bookingNumber ?? null, amountInr: amount, status, updatedAt,
      })),
    },
  });
});

module.exports = router;
