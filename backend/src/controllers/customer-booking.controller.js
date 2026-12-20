const crypto = require("node:crypto");
const { z } = require("zod");
const mongoose = require("mongoose");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const HttpError = require("../utils/http-error");
const publicBooking = require("../utils/public-booking");
const { customerCancellationFilter } = require("../services/booking-policies.service");
const { addressError, cityError, pinError, normalizeAddress } = require("../../../packages/validation/address.mjs");

const schema = z.object({
  serviceId: z.string().trim().min(1).max(120),
  checkoutRequestId: z.uuid().optional(),
  address: z.object({
    label: z.string().trim().min(1).max(40),
    line1: z.string().max(300).transform(normalizeAddress).refine(value => !addressError(value)),
    city: z.string().max(80).transform(normalizeAddress).refine(value => !cityError(value)),
    pinCode: z.string().trim().refine(value => !pinError(value)),
  }),
  slotDate: z.iso.date(),
  slotTime: z.string().trim().min(3).max(60),
});

const { availableCategories } = require("../services/job-offers");
const { prepareCart } = require("../services/cart.service");
const Offer = require("../models/Offer");
const { active, discount } = require("../services/offer.service");
const cartSchema = z.object({
  coupon: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/).optional(),
  address: schema.shape.address, checkoutRequestId: z.uuid(),
  items: z.array(schema.pick({ serviceId: true, slotDate: true, slotTime: true }).extend({
    expectedBasePrice: z.number().int().nonnegative().optional(),
    expectedInspectionFee: z.number().int().nonnegative().optional(),
  })).min(1).max(20),
});
const cancelled = { $set: { status: "cancelled" }, $unset: { slotKey: 1 } };

async function expireHolds() {
  await Booking.updateMany({ ...customerCancellationFilter, holdUntil: { $lte: new Date() } }, cancelled);
}

async function lastAddress(req, res) {
  const filter = { userId: req.user._id };
  if (req.query.pinCode !== undefined) {
    filter["address.pinCode"] = z.string().refine(value => !pinError(value)).parse(req.query.pinCode);
  }
  // Older bookings may predate address validation. Skip those without exposing booking details.
  const cursor = Booking.find(filter).select("address -_id").sort({ createdAt: -1, _id: -1 }).lean().cursor({ batchSize: 5 });
  let address = null;
  try {
    for await (const row of cursor) {
      const result = schema.shape.address.safeParse(row.address);
      if (result.success) {
        const { line1, city, pinCode } = result.data;
        address = { line1, city, pinCode };
        break;
      }
    }
  } finally {
    await cursor.close();
  }
  return res.json({ address });
}

async function createBooking(req, res) {
  const parsed = req.body?.items ? cartSchema.safeParse(req.body) : schema.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, "BOOKING_INVALID", "Check the service, appointment and address.");
  const { address, checkoutRequestId = crypto.randomUUID(), items = [parsed.data] } = parsed.data;
  const userId = req.user._id;
  const request = { userId, checkoutRequestId };
  await expireHolds();
  const existing = await Booking.findOne(request).lean();
  if (existing) return res.json({ booking: publicBooking(existing) });
  const ids = items.map(i => i.serviceId);
  const services = await Service.find({ isActive: true, $or: [{ id: { $in: ids } },
    { _id: { $in: ids.filter(id => mongoose.isObjectIdOrHexString(id)) } }] }).lean();
  const lines = prepareCart(items, services, address);
  const coverage = await availableCategories(address.pinCode);
  if (services.some(service => !coverage.includes(service.categorySlug))) {
    throw new HttpError(409, "SERVICE_UNAVAILABLE", "A provider is no longer available for this PIN. Review your address or services.");
  }
  const { coupon } = parsed.data;
  const savings = coupon ? discount(lines, items, await Offer.findOne({ ...active(), code: coupon, customers: { $ne: userId } }).lean()) : 0;
  const checkoutId = new mongoose.Types.ObjectId();
  const checkoutTotal = lines.reduce((sum, line) => sum + Math.round(line.totalAmount * 100), 0) / 100;
  const holdUntil = new Date(Date.now() + 15 * 60 * 1000);
  const bookings = lines.map((line, index) => ({
    ...line, userId, coupon, discount:savings, holdUntil, checkoutId, checkoutTotal, checkoutSize: lines.length,
    ...(index === 0 ? { _id: checkoutId, checkoutRequestId } : {}),
    bookingNumber: "SV-" + crypto.randomBytes(6).toString("hex").toUpperCase(),
  }));
  try {
    const booking = await mongoose.connection.transaction(async session => {
      const conflict = await Booking.exists({ "address.pinCode": address.pinCode,
        status: { $nin: ["cancelled", "completed"] }, $or: lines.map(({ slotDate, slotTime }) => ({ slotDate, slotTime })) }).session(session);
      if (conflict) throw new HttpError(409, "SLOT_UNAVAILABLE", "An appointment is taken. Choose another time.");
      const created = await Booking.insertMany(bookings, { session });
      return created[0];
    });
    return res.status(201).json({ booking: publicBooking(booking) });
  } catch (error) {
    if (error.code !== 11000 && error.code !== "SLOT_UNAVAILABLE") throw error;
    const retry = await Booking.findOne(request).lean();
    if (retry) return res.json({ booking: publicBooking(retry) });
    throw new HttpError(409, "SLOT_UNAVAILABLE", "An appointment is taken. Choose another time.");
  }
}

async function listBookings(req, res) {
  await expireHolds();
  const bookings = await Booking.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
  return res.json({ bookings: bookings.map(publicBooking) });
}

function bookingFilter(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
  return { _id: req.params.id, userId: req.user._id };
}

async function getBooking(req, res) {
  const booking = await Booking.findOne(bookingFilter(req)).lean();
  if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
  return res.json({ booking: publicBooking(booking) });
}

async function cancelBooking(req, res) {
  const filter = bookingFilter(req);
  const source = await Booking.findOne(filter).lean();
  if (!source) throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
  await mongoose.connection.transaction(async session => {
    const group = source.checkoutId ? { checkoutId: source.checkoutId, userId: filter.userId } : filter;
    const result = await Booking.updateMany({ ...group, ...customerCancellationFilter }, {
      ...cancelled, $push: { statusHistory: { status: "cancelled", actorId: String(req.user._id), at: new Date() } },
    }, { session });
    if (result.modifiedCount !== (source.checkoutSize || 1)) throw new HttpError(409, "BOOKING_NOT_CANCELLABLE", "This checkout can no longer be cancelled.");
  });
  return res.json({ booking: publicBooking(await Booking.findOne(filter).lean()) });
}

module.exports = { createBooking, listBookings, getBooking, cancelBooking, lastAddress };
