require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const Category = require("../models/Category");
const Service = require("../models/Service");
const { categories, services } = require("../data/catalog.seed");

async function seed() {
  if (process.env.NODE_ENV === "production" || !process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) {
    throw new Error("This command is for the development catalog and requires Razorpay test mode.");
  }
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8_000 });
  await Promise.all([Category.init(), Service.init()]);
  const categoryResult = await Category.bulkWrite(categories.map((category) => ({
    updateOne: { filter: { slug: category.slug }, update: { $setOnInsert: { ...category, isActive: true } }, upsert: true, timestamps: false },
  })));
  const serviceResult = await Service.bulkWrite(services.map((service) => ({
    updateOne: { filter: { id: service.id }, update: { $setOnInsert: { ...service, isActive: true } }, upsert: true, timestamps: false },
  })));
  console.log(`Inserted ${categoryResult.upsertedCount} categories and ${serviceResult.upsertedCount} services.`);
}

seed().catch((error) => {
  console.error(`Catalog setup failed (${error.code || error.name}).`);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
