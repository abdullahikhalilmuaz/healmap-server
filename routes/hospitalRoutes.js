const express = require("express");
const router = express.Router();
const {
  listHospitals,
  nearbyHospitals,
  getHospitalBySlug,
  getHospitalById,
  createHospital,
  updateHospital,
  deleteHospital,
  verifyHospital,
} = require("../controllers/hospitalController");
const { protect, authorize, optionalAuth } = require("../middleware/authMiddleware");

router.get("/", listHospitals);
router.get("/nearby", nearbyHospitals);
router.get("/id/:id", getHospitalById);
router.get("/:slug", getHospitalBySlug);

router.post("/", protect, authorize("admin"), createHospital);
router.put("/:id", protect, authorize("admin"), updateHospital);
router.delete("/:id", protect, authorize("admin"), deleteHospital);
router.put("/:id/verify", protect, authorize("admin"), verifyHospital);

module.exports = router;
