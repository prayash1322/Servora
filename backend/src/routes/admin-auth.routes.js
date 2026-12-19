const express = require("express");
const { rateLimit } = require("express-rate-limit");
const controller = require("../controllers/admin-auth.controller");
const { requireAdminSession } = require("../middleware/require-admin-session");
const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { error: { code: "LOGIN_RATE_LIMITED", message: "Too many login attempts" } } });

router.post("/login", loginLimiter, controller.login);
router.post("/logout", requireAdminSession, controller.logout);
router.get("/me", requireAdminSession, controller.me);

module.exports = router;
