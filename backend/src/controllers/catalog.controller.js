const Category = require("../models/Category");
const Service = require("../models/Service");

async function listCategories(_req, res, next) {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ categories });
  } catch (error) { next(error); }
}

async function listServices(req, res, next) {
  try {
    const filter = { isActive: true };
    if (req.query.category) filter.categorySlug = req.query.category;
    const services = await Service.find(filter).sort({ title: 1 }).lean();
    res.json({ services });
  } catch (error) { next(error); }
}

async function getService(req, res, next) {
  try {
    const service = await Service.findOne({ $or: [{ id: req.params.id }, { slug: req.params.id }], isActive: true }).lean();
    if (!service) return res.status(404).json({ error: { code: "SERVICE_NOT_FOUND", message: "Service not found" } });
    if (service._id) {
      const [aggregate] = await require("../models/Booking").aggregate([
        { $match: { serviceId: service._id, status: "completed", rating: { $gte: 1 } } },
        { $group: { _id: null, stars: { $avg: "$rating" }, count: { $sum: 1 } } },
      ]);
      if (aggregate) service.ratings = { stars: aggregate.stars, count: aggregate.count };
    }
    return res.json({ service });
  } catch (error) { return next(error); }
}

module.exports = { listCategories, listServices, getService };
