const router = require("express").Router();
const Offer = require("../models/Offer");
const Service = require("../models/Service");
const { requireAdminSession } = require("../middleware/require-admin-session");
const { active, offerSchema } = require("../services/offer.service");
const HttpError = require("../utils/http-error");

router.get("/offers", async (_req,res) => {
  const offers = await Offer.find(active()).select("title code percent endsAt serviceId").sort({ endsAt:1 }).limit(100).lean();
  res.json({ offers });
});
router.get("/admin/catalog/offers", requireAdminSession, async (_req,res) => {
  res.json({offers:await Offer.find().select("-customers").sort({createdAt:-1}).limit(50).lean()});
});
router.post("/admin/catalog/offers", requireAdminSession, async (req,res) => {
  const input = offerSchema.parse(req.body);
  if (input.serviceId && !await Service.exists({id:input.serviceId,isActive:true})) throw new HttpError(400,"INVALID_SERVICE","Choose an active service.");
  try {
    await Offer.create(input);
    res.status(201).json({code:input.code});
  } catch (e) {
    if(e.code===11000) throw new HttpError(409,"CODE_EXISTS","Choose another coupon code.");
    throw e;
  }
});
router.post("/admin/catalog/offers/status",requireAdminSession,async(req,res)=>{
  const {code,enabled}=req.body || {};
  if(typeof enabled!=="boolean" || typeof code!=="string") throw new HttpError(400,"INVALID_OFFER","Choose a valid offer.");
  const result = await Offer.updateOne({code},{$set:{enabled}});
  if(!result.matchedCount) throw new HttpError(404,"MISSING_OFFER","Offer not found.");
  res.json({enabled});
});
module.exports=router;
