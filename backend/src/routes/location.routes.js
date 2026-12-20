const router = require("express").Router();
const { availableServices } = require("../services/job-offers");
const pins = require("../services/surat-pins.json");

const locations = Object.entries(pins).flatMap(([pinCode, areas]) =>
  areas.map(area => ({ city: "Surat", area, pinCode })));

router.get("/search", (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  if (q.length < 2 || q.length > 80) return res.json({ locations: [] });
  const matches = locations.filter(item => item.pinCode.startsWith(q)
    || item.area.toLowerCase().includes(q) || q === "surat");
  const results = q === "surat" || /^\d{2,5}$/.test(q)
    ? [...new Map(matches.map(item => [item.pinCode, item])).values()]
    : matches;
  res.json({ locations: results.slice(0, 80) });
});

router.get("/availability", async (req, res) => {
  const { pinCode } = req.query;
  if (typeof pinCode !== "string" || !/^[1-9]\d{5}$/.test(pinCode)) {
    return res.status(400).json({ message: "Enter a six-digit PIN code." });
  }
  const services = await availableServices(pinCode);
  res.set("Cache-Control", "no-store").json({
    areas: pins[pinCode] || [],
    categorySlugs: [...new Set(services.map(s => s.categorySlug))],
    serviceIds: services.map(s => s.id),
  });
});

module.exports = router;
