const express = require("express");
const controller = require("../controllers/catalog.controller");
const router = express.Router();

router.get("/categories", controller.listCategories);
router.get("/services", controller.listServices);
router.get("/services/:id", controller.getService);

module.exports = router;
