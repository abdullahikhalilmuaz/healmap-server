const express = require("express");
const router = express.Router();
const {
  findNearest,
  listMyRequests,
  updateStatus,
} = require("../controllers/emergencyController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");

router.post("/nearest", optionalAuth, findNearest);
router.get("/mine", protect, listMyRequests);
router.put("/:id/status", protect, updateStatus);

module.exports = router;
