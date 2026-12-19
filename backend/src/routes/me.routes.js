const express = require("express");
const { requireClerkAuth: auth } = require("../middleware/require-clerk-auth");
const controller = require("../controllers/me.controller");
const router = express.Router();

router.post("/sync", auth, controller.syncProfile);
router.get("/", auth, controller.me);

module.exports = router;
