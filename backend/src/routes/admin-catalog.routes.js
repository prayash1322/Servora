const express = require("express");
const { requireAdminSession } = require("../middleware/require-admin-session");
const Category = require("../models/Category");
const Service = require("../models/Service");
const { z } = require("zod");
const HttpError = require("../utils/http-error");
const router = express.Router();
const categorySchema = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(2).max(80), eyebrow: z.string().max(120).optional() });
const serviceSchema = z.object({ id: z.string().regex(/^[a-zA-Z0-9_-]{2,100}$/), slug: z.string().regex(/^[a-z0-9-]+$/), categorySlug: z.string().min(2), title: z.string().min(2).max(120), description: z.string().min(10).max(500), basePrice: z.number().int().nonnegative(), inspectionFee: z.number().int().nonnegative(), estimatedMins: z.number().int().positive(), warrantyDays: z.number().int().nonnegative(), inclusions: z.array(z.string()).default([]), exclusions: z.array(z.string()).default([]), isActive: z.boolean().default(true) });

const validTotal = ({ basePrice, inspectionFee }) =>
  basePrice + inspectionFee > 0 && Number.isSafeInteger((basePrice + inspectionFee) * 100);
const pricingSchema = serviceSchema.pick({ basePrice: true, inspectionFee: true }).strict().refine(validTotal);

router.use(requireAdminSession);

router.get("/services", async (_req, res) => {
  const services = await Service.find({}).sort({ title: 1 }).lean();
  res.json({ services });
});

async function publish(res, Model, field, input) {
  try {
    const record = await Model.create(input);
    return res.status(201).json({ [field]: record });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "CATALOG_DUPLICATE", "This entry already exists.");
    throw error;
  }
}

router.post("/categories", async (req, res) => {
  return publish(res, Category, "category", categorySchema.parse(req.body));
});

router.post("/services", async (req, res) => {
  const input = serviceSchema.refine(validTotal).parse(req.body);
  if (!await Category.exists({ slug: input.categorySlug, isActive: true })) {
    throw new HttpError(400, "CATEGORY_NOT_FOUND", "Category not found");
  }
  const keys = [input.id, input.slug];
  if (await Service.exists({ $or: [{ id: { $in: keys } }, { slug: { $in: keys } }] })) {
    throw new HttpError(409, "CATALOG_DUPLICATE", "This service URL is already in use.");
  }
  return publish(res, Service, "service", input);
});

router.patch("/services/:id/pricing", async (req, res) => {
  const pricing = pricingSchema.parse(req.body);
  const service = await Service.findOneAndUpdate(
    { id: serviceSchema.shape.id.parse(req.params.id) },
    { $set: pricing }, { new: true, runValidators: true }
  ).lean();
  if (!service) throw new HttpError(404, "SERVICE_NOT_FOUND", "Service not found");
  res.json({ service });
});

router.patch("/services/:id/status", async (req, res) => {
  const active = z.object({ isActive: z.boolean() }).parse(req.body);
  const service = await Service.findOneAndUpdate({ id: req.params.id }, { $set: active }, { new: true }).lean();
  if (!service) throw new HttpError(404, "SERVICE_NOT_FOUND", "Service not found");
  res.json({ service });
});

module.exports = router;
