const Provider = require("../models/Provider");
const User = require("../models/User");
const Category = require("../models/Category");
const Service = require("../models/Service");
const { times } = require("./cart.service");

const normalize = value => String(value || "").normalize("NFKC").toLowerCase()
  .replace(/\band\b/g, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "");

// Compatibility for existing free-text profiles. New options come from the catalog.
const aliases = new Map([
  ["electrician", "electrical"], ["electician", "electrical"], ["plumber", "plumbing"],
  ["ac", "accooling"], ["acrepair", "accooling"],
]);

function qualifications(providers) {
  const keys = new Set();
  for (const provider of providers) {
    for (const value of [provider.tradeCategory, ...(provider.skills || [])]) {
      if (!value) continue;
      const base = value.trim().replace(/\s+(specialist|technician|professional|expert)$/i, "");
      const key = normalize(base);
      keys.add(normalize(value));
      if (!key) continue;
      keys.add(key);
      if (aliases.has(key)) keys.add(aliases.get(key));
    }
  }
  keys.delete("");
  return keys;
}

function matchesLabel(keys, label) {
  if (keys.has(normalize(label))) return true;
  // A technician may name the equipment instead of appending "repair".
  const equipment = label?.match(/^(.+?)\s+repair$/i)?.[1];
  if (!equipment) return false;
  return equipment.split(/\s*(?:&|\band\b)\s*/i).some(part =>
    keys.has(normalize(part)) || keys.has(normalize(part + " repair")));
}

async function matchingServices(providers, requested) {
  if (!providers.length) return [];
  const keys = qualifications(providers);
  const categories = await Category.find({ isActive: true }).select("name slug").lean();
  const active = new Set(categories.map(c => c.slug));
  const broad = new Set(categories.filter(c => matchesLabel(keys, c.name) || keys.has(normalize(c.slug)))
    .map(c => c.slug));
  const services = requested ?? await Service.find({ isActive: true, categorySlug: { $in: [...active] } })
    .select("id slug title categorySlug").lean();
  return services.filter(s => active.has(s.categorySlug) && (broad.has(s.categorySlug)
    || matchesLabel(keys, s.title) || keys.has(normalize(s.slug))));
}

async function availableServices(pinCode, requested) {
  const providers = await Provider.find({
    servicePinCodes: pinCode, verificationStatus: "approved", isVerified: true, isAvailable: true,
  }).select("userId tradeCategory skills").lean();
  if (!providers.length) return [];
  const users = await User.distinct("_id", {
    _id: { $in: providers.map(p => p.userId) }, status: "active", role: "provider",
  });
  const active = new Set(users.map(String));
  const eligible = providers.filter(p => active.has(String(p.userId)));
  return matchingServices(eligible, requested);
}

// Generate the same eligibility filter for discovery and the atomic claim.
async function offerFilter(provider, now = new Date()) {
  if (!provider.isAvailable || !provider.isVerified || provider.verificationStatus !== "approved"
    || !provider.servicePinCodes?.length) return null;
  const ids = (await matchingServices([provider])).map(service => service._id);
  if (!ids.length) return null;

  const local = new Date(now.getTime() + 330 * 60000).toISOString();
  const today = local.slice(0, 10);
  const remaining = [...times].filter(([, start]) => start > local.slice(11, 16)).map(([slot]) => slot);
  return {
    status: "paid", paymentStatus: "paid", providerId: null,
    serviceId: { $in: ids }, "address.pinCode": { $in: provider.servicePinCodes },
    $or: [{ slotDate: { $gt: today } }, { slotDate: today, slotTime: { $in: remaining } }],
  };
}

module.exports = { offerFilter, availableServices };
