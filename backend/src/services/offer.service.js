const Offer = require("../models/Offer");
const HttpError = require("../utils/http-error");
const { z } = require("zod");
const offerSchema = z.object({
  title: z.string().trim().min(2).max(60), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/),
  startsAt: z.iso.datetime(), endsAt: z.iso.datetime(), enabled: z.boolean(),
  percent: z.number().int().min(1).max(90), limit: z.number().int().min(1).max(10000),
  serviceId: z.string().max(120).default(""),
}).refine(v=>Date.parse(v.startsAt)<Date.parse(v.endsAt) && Date.parse(v.endsAt)>Date.now());
function active(now = new Date()) {
  return { enabled: true, startsAt: { $lte: now }, endsAt: { $gt: now }, $expr: { $lt: ["$used", "$limit"] } };
}
const unavailable = () => new HttpError(409, "COUPON_UNAVAILABLE", "This offer expired, reached its limit or was already used. Remove the code and try again.");
function discount(lines, items, offer) {
  if (!offer) throw unavailable();
  let amount = 0;
  lines.forEach((line,i) => {
    if (offer.serviceId && items[i].serviceId !== offer.serviceId) return;
    const paise = Math.round(line.totalAmount * offer.percent);
    line.totalAmount = (Math.round(line.totalAmount * 100) - paise) / 100;
    amount += paise;
  });
  if (!amount) throw new HttpError(409, "COUPON_INELIGIBLE", "The code does not apply to these services.");
  return amount / 100;
}
async function claim(booking,session) {
  if (!booking.coupon || booking.checkoutStartedAt) return;
  const result = await Offer.updateOne({ ...active(), code: booking.coupon, customers: { $ne: booking.userId } },
    { $inc:{used:1}, $push:{customers:booking.userId} },{session});
  if (!result.modifiedCount) throw unavailable();
}
module.exports = { offerSchema, active, discount, claim };
