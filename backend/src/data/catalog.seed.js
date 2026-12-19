const categories = [
  { slug: "electrical", name: "Electrical", eyebrow: "Power, fixed" },
  { slug: "plumbing", name: "Plumbing", eyebrow: "Water, flowing" },
  { slug: "ac-cooling", name: "AC & cooling", eyebrow: "Comfort, restored" },
];

const services = [
  {
    id: "electrical-fan-installation",
    slug: "fan-installation",
    categorySlug: "electrical",
    title: "Fan installation",
    description: "Safe, tidy installation for ceiling and wall fans.",
    basePrice: 349,
    inspectionFee: 99,
    estimatedMins: 60,
    warrantyDays: 30,
    inclusions: ["Mounting and wiring", "Safety check", "Cleanup"],
    exclusions: ["New fan purchase"],
  },
  {
    id: "plumbing-tap-repair",
    slug: "tap-repair",
    categorySlug: "plumbing",
    title: "Tap & mixer repair",
    description:
      "Fix leaks, stiff handles, and loose fittings without the guesswork.",
    basePrice: 249,
    inspectionFee: 99,
    estimatedMins: 45,
    warrantyDays: 30,
    inclusions: ["Inspection", "Minor adjustment", "Work-area cleanup"],
    exclusions: ["Replacement parts"],
  },
  {
    id: "ac-split-service",
    slug: "split-ac-service",
    categorySlug: "ac-cooling",
    title: "Split AC service",
    description:
      "A thorough clean and performance check for a cooler, quieter room.",
    basePrice: 599,
    inspectionFee: 99,
    estimatedMins: 75,
    warrantyDays: 30,
    inclusions: ["Filter and coil clean", "Drain check", "Performance test"],
    exclusions: ["Gas refill", "Major parts"],
  },
];

module.exports = { categories, services };
