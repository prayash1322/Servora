const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const mongoose = require("mongoose");
const catalogRoutes = require("./routes/catalog.routes");
const adminAuthRoutes = require("./routes/admin-auth.routes");
const meRoutes = require("./routes/me.routes");
const providerRoutes = require("./routes/provider.routes");
const adminProviderRoutes = require("./routes/admin-provider.routes");
const customerBookingRoutes = require("./routes/customer-booking.routes");
const paymentRoutes = require("./routes/payment.routes");
const adminCatalogRoutes = require("./routes/admin-catalog.routes");
const adminBookingRoutes = require("./routes/admin-bookings.routes");
const adminOverviewRoutes = require("./routes/admin-overview.routes");
const providerJobsRoutes = require("./routes/provider-jobs.routes");
const locationRoutes = require("./routes/location.routes");
const quoteRoutes = require("./routes/quote.routes");
const paymentController = require("./controllers/payment.controller");
const { originsSchema } = require("./config/env");
const { createSecurityMiddleware } = require("./middleware/security");
const errorHandler = require("./middleware/error-handler");

const app = express();
// Render terminates public requests at its ingress. Never trust the whole forwarded chain.
if (process.env.RENDER === "true") app.set("trust proxy", 1);

app.disable("x-powered-by");
const security = createSecurityMiddleware();
app.use(security.headers);
app.use(cors({ origin: originsSchema.parse(process.env.CLIENT_ORIGIN) }));
// Render probes must stay reachable even when the shared API quota is exhausted.
app.get("/api/health", (_req, res) => res.set("Cache-Control", "no-store").json({ status: "ok" }));
app.get("/api/ready", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.set("Cache-Control", "no-store").status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
});
app.use(security.limiter);
app.post("/api/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }), paymentController.webhook);
app.use(express.json({ limit: "100kb" }));
app.use(security.sanitize);
app.use(cookieParser());
app.use(["/api/admin", "/api/me", "/api/providers", "/api/provider", "/api/bookings", "/api/payments", "/api/quotes"], (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
app.use("/api", catalogRoutes);
app.use("/api", require("./routes/offers"));
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/me", meRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/admin/providers", adminProviderRoutes);
app.use("/api/bookings", customerBookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin/catalog", adminCatalogRoutes);
app.use("/api/admin/bookings", adminBookingRoutes);
app.use("/api/admin/overview", adminOverviewRoutes);
app.use("/api/provider/jobs", providerJobsRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/quotes", quoteRoutes);
app.use(errorHandler);

module.exports = app;
