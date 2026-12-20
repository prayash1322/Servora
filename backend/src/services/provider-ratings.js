const Booking = require("../models/Booking");

// Compute from completed bookings so both portals see the same source of truth.
async function providerRatings(ids) {
  if (!ids.length) return new Map();
  const summaries = await Booking.aggregate([
    { $match: { providerId: ids.length === 1 ? ids[0] : { $in: ids },
      status: "completed", rating: { $gte: 1, $lte: 5 } } },
    { $sort: { updatedAt: -1, _id: -1 } },
    { $group: { _id: "$providerId", count: { $sum: 1 }, average: { $avg: "$rating" },
      latest: { $firstN: { input: "$rating", n: 5 } } } },
  ]);
  return new Map(summaries.map(({ _id, ...summary }) => [String(_id), summary]));
}

module.exports = providerRatings;
