const Provider = require("../models/Provider");
const User = require("../models/User");
const Category = require("../models/Category");
const Service = require("../models/Service");
const { times } = require("./cart.service");

const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const trades = new Map([
  ["electrician", "electrical"], ["electician", "electrical"],
  ["plumber", "plumbing"], ["actechnician", "accooling"],
  ["acrepair", "accooling"], ["acrepairspecialist", "accooling"], ["computertechnician", "computerrepair"],
]);

function matchesTrade(category, value) {
  const trade = normalize(value);
  return trade && [normalize(category.slug), normalize(category.name)]
    .some(key => key === trade || key === trades.get(trade));
}

// Use exact category names or known aliases from the reviewed profile.
function matchesProvider(category, provider) {
  return matchesTrade(category, provider.tradeCategory)
    || provider.skills?.some(skill => matchesTrade(category, skill));
}

async function availableCategories(pinCode) {
  const providers = await Provider.find({
    servicePinCodes: pinCode, verificationStatus: "approved", isVerified: true, isAvailable: true,
  }).select("userId tradeCategory skills").lean();
  if (!providers.length) return [];
  const users = await User.distinct("_id", {
    _id: { $in: providers.map(p => p.userId) }, status: "active", role: "provider",
  });
  const active = new Set(users.map(String));
  const eligible = providers.filter(p => active.has(String(p.userId)));
  const categories = await Category.find({ isActive: true }).select("name slug").lean();
  return categories.filter(c => eligible.some(p => matchesProvider(c, p))).map(c => c.slug);
}

// Generate the same eligibility filter for discovery and the atomic claim.
async function offerFilter(provider, now = new Date()) {
  if (!provider.isAvailable || !provider.isVerified || provider.verificationStatus !== "approved"
    || !provider.servicePinCodes?.length) return null;
  const categories = await Category.find({ isActive: true }).select("name slug").lean();
  const matches = categories.filter(c => matchesProvider(c, provider));
  if (!matches.length) return null;
  const ids = await Service.distinct("_id", { categorySlug: { $in: matches.map(c => c.slug) } });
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

module.exports = { offerFilter, availableCategories };
